/* Each wardrobe layer is painted on its portrait. The seat must touch the
   anchor and the center column must line up with that anchor. */
const http = require("http");
const fs = require("fs");
const path = require("path");
const assert = require("assert");

const root = path.join(__dirname, "..");
const chrome = process.env.CHROME || "/usr/local/bin/google-chrome";
const puppeteer = require("/tmp/node_modules/puppeteer-core");
const meta = JSON.parse(fs.readFileSync(path.join(root, "assets/characters/80s/gear/meta.json"), "utf8"));
const app = fs.readFileSync(path.join(root, "app.v0-6-0.js"), "utf8");

assert(app.includes('["pan","Feather Cap"]'), "feather cap is in the catalog");
assert(app.includes('["wizard","Wizard Cap"]'), "wizard cap is in the catalog");
assert(app.includes('["frost","Snowflake Tiara"]'), "snowflake tiara is in the catalog");
assert(!app.includes("Space helmet"), "space helmet is gone");
assert(!app.includes('["visor","Helper Visor"]'), "helper visor is gone");
assert(!app.includes("Chef hat"), "chef hat is gone");
assert(app.includes("head:null,face:null,neck:null,back:null,fx:null"), "a fresh closet is undressed");

function serve() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const url = req.url.split("?")[0];
      const file = path.join(root, url === "/" ? "index.html" : decodeURIComponent(url.replace(/^\/+/, "")));
      if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
        res.writeHead(404); res.end(); return;
      }
      res.setHeader("Cache-Control", "no-store");
      res.end(fs.readFileSync(file));
    });
    server.listen(0, "127.0.0.1", () => resolve(server));
  });
}

(async () => {
  const server = await serve();
  const origin = "http://127.0.0.1:" + server.address().port;
  const browser = await puppeteer.launch({
    executablePath: chrome,
    headless: "new",
    args: ["--no-sandbox", "--disable-dev-shm-usage"]
  });
  const page = await browser.newPage();
  await page.goto(origin + "/assets/characters/80s/gear/meta.json", { waitUntil: "domcontentloaded" });
  const failures = await page.evaluate(async (origin, meta) => {
    function load(src) {
      return new Promise((resolve, reject) => {
        const im = new Image();
        im.onload = () => resolve(im);
        im.onerror = () => reject(new Error(src));
        im.src = src;
      });
    }
    function sideUp(x, y, origin, rot) {
      const c = Math.cos(rot), s = Math.sin(rot);
      const dx = x - origin[0], dy = y - origin[1];
      return [dx * c - dy * s, dx * s - dy * c];
    }
    const portraits = {
      bear: "/assets/characters/80s/bear-80s-avatar.png",
      kenai: "/assets/characters/80s/kenai-80s-avatar.png",
      marina: "/assets/characters/80s/marina-80s.webp",
      marinaA: "/assets/characters/80s/marina-80s-avatar.png"
    };
    // Measured pupil pairs, and the face ellipse glow must not paint.
    const PUPILS = {
      bear: [[121.3, 79.5], [178.4, 86.6]],
      kenai: [[79.5, 110.6], [123.0, 119.9]],
      marina: [[238.8, 99.7], [297.9, 101.0]],
      marinaA: [[101.3, 80.9], [156.7, 80.8]]
    };
    const FACE = {
      bear: [150, 108, 64, 55],
      kenai: [104, 128, 58, 50],
      marina: [270, 118, 72, 58],
      marinaA: [128, 88, 58, 48]
    };
    const bodyOf = {};
    const bad = [];
    for (const kind of Object.keys(meta)) {
      if (kind.charAt(0) === "_") continue;
      const pack = meta[kind];
      const A = pack.anchors;
      if (pack.ox !== 0 || pack.oy !== 0 || pack.w !== pack.pw || pack.h !== pack.ph) {
        bad.push(kind + " layer is not registered at 0,0 scale 1");
      }
      for (const item of Object.keys(pack.items)) {
        const info = pack.items[item];
        if (!info.file) continue;
        const im = await load(origin + "/assets/characters/80s/gear/" + kind + "/" + info.file);
        if (im.naturalWidth !== pack.pw || im.naturalHeight !== pack.ph) {
          bad.push(kind + " " + item + " size");
          continue;
        }
        const canvas = document.createElement("canvas");
        canvas.width = im.naturalWidth;
        canvas.height = im.naturalHeight;
        const ctx = canvas.getContext("2d");
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(im, 0, 0);
        const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
        const xs = [], ys = [], wts = [];
        for (let y = 0; y < canvas.height; y++) {
          for (let x = 0; x < canvas.width; x++) {
            const a = data[(y * canvas.width + x) * 4 + 3];
            if (a > 32) { xs.push(x); ys.push(y); wts.push(a); }
          }
        }
        if (!xs.length) { bad.push(kind + " " + item + " empty"); continue; }
        const slot = info.slot;
        let visible = xs.length;
        if (slot === "back") {
          if (!bodyOf[kind]) {
            const face = await load(origin + portraits[kind]);
            const pc = document.createElement("canvas");
            pc.width = face.naturalWidth; pc.height = face.naturalHeight;
            const pctx = pc.getContext("2d");
            pctx.drawImage(face, 0, 0);
            bodyOf[kind] = pctx.getImageData(0, 0, pc.width, pc.height).data;
          }
          const body = bodyOf[kind];
          visible = 0;
          for (let i = 0; i < xs.length; i++) {
            const bi = (ys[i] * canvas.width + xs[i]) * 4 + 3;
            if (body[bi] < 40) visible++;
          }
        }
        const minVisible = slot === "back" ? 500 : 120;
        if (visible < minVisible) bad.push(kind + " " + item + " only " + visible + " visible pixels");
        const hh = A.headH;
        if (slot === "fx") {
          let mass = 0, sx = 0, sy = 0;
          for (let i = 0; i < xs.length; i++) { mass += wts[i]; sx += xs[i] * wts[i]; sy += ys[i] * wts[i]; }
          const cx = sx / mass, cy = sy / mass;
          // A halo sits around the silhouette, so the centroid is near the body, not on one point.
          if (Math.abs(cx - A.fx[0]) > canvas.width * 0.25) bad.push(kind + " " + item + " fx x " + cx.toFixed(1));
          if (Math.abs(cy - A.fx[1]) > canvas.height * 0.50) bad.push(kind + " " + item + " fx y " + cy.toFixed(1));
          const face = FACE[kind];
          let onFace = 0;
          for (let y = 0; y < canvas.height; y++) {
            for (let x = 0; x < canvas.width; x++) {
              if (data[(y * canvas.width + x) * 4 + 3] <= 0) continue;
              const nx = (x - face[0]) / face[2], ny = (y - face[1]) / face[3];
              if (nx * nx + ny * ny <= 1) onFace++;
            }
          }
          if (onFace) bad.push(kind + " " + item + " glow on face " + onFace);
          continue;
        }
        let originPt, rot, lim;
        if (slot === "face") {
          const pupils = PUPILS[kind];
          const mid = [(pupils[0][0] + pupils[1][0]) / 2, (pupils[0][1] + pupils[1][1]) / 2];
          let mass = 0, mx = 0, my = 0;
          for (let i = 0; i < xs.length; i++) { mass += wts[i]; mx += xs[i] * wts[i]; my += ys[i] * wts[i]; }
          const cx = mx / mass, cy = my / mass;
          let target = mid;
          if (item === "monocle") {
            const d0 = Math.hypot(cx - pupils[0][0], cy - pupils[0][1]);
            const d1 = Math.hypot(cx - pupils[1][0], cy - pupils[1][1]);
            target = d0 <= d1 ? pupils[0] : pupils[1];
          }
          const off = Math.hypot(cx - target[0], cy - target[1]);
          if (off > canvas.width * 0.03) bad.push(kind + " " + item + " off pupil " + off.toFixed(1));
        }
        if (slot === "head") { originPt = A.head; rot = A.rot; lim = A.headW; }
        else if (slot === "face" && item === "monocle") {
          originPt = A.eyeNear;
          let best = Infinity, mass = 0, mx = 0, my = 0;
          for (let i = 0; i < xs.length; i++) {
            const d = Math.hypot(xs[i] - originPt[0], ys[i] - originPt[1]);
            if (d < best) best = d;
            mass += wts[i]; mx += xs[i] * wts[i]; my += ys[i] * wts[i];
          }
          if (best > 0.45 * hh) bad.push(kind + " " + item + " touch " + best.toFixed(2));
          continue;
        } else if (slot === "face") { originPt = A.eye; rot = A.eyeRot; lim = A.eyeW; }
        else if (slot === "neck") { originPt = A.neck; rot = A.rot; lim = A.neckW; }
        else { originPt = A.back; rot = 0; lim = A.backW; }
        let best = Infinity, seatW = 0, seatS = 0, seatN = 0;
        for (let i = 0; i < xs.length; i++) {
          const d = Math.hypot(xs[i] - originPt[0], ys[i] - originPt[1]);
          if (d < best) best = d;
          const su = sideUp(xs[i], ys[i], originPt, rot);
          const side = su[0], up = su[1];
          const near = slot === "head"
            ? Math.abs(side) <= A.headW * 0.34 && up >= -1.5
            : Math.abs(up) <= 0.14 * hh && Math.abs(side) <= lim * 0.7;
          if (near) { seatN++; seatW += wts[i]; seatS += side * wts[i]; }
        }
        if (slot === "head") {
          const rows = new Map();
          for (let i = 0; i < xs.length; i++) {
            const y = ys[i];
            const cur = rows.get(y) || { min: xs[i], max: xs[i] };
            if (xs[i] < cur.min) cur.min = xs[i];
            if (xs[i] > cur.max) cur.max = xs[i];
            rows.set(y, cur);
          }
          let maxSpan = 0, spanCx = 0;
          for (const cur of rows.values()) {
            const span = cur.max - cur.min;
            if (span > maxSpan) { maxSpan = span; spanCx = (cur.min + cur.max) / 2; }
          }
          if (maxSpan < 0.60 * A.headW) bad.push(kind + " " + item + " width " + maxSpan.toFixed(0) + " < " + (0.60 * A.headW).toFixed(0));
          if (best > 0.22 * hh) bad.push(kind + " " + item + " off the skull " + best.toFixed(1));
          if (Math.abs(spanCx - originPt[0]) > 0.18 * A.headW) bad.push(kind + " " + item + " off center");
        } else {
          if (best > 0.55 * hh) bad.push(kind + " " + item + " touch " + best.toFixed(2));
        }
      }
    }
    return bad;
  }, origin, meta);
  await browser.close();
  server.close();
  if (failures.length) {
    console.error(failures.join("\n"));
    process.exit(1);
  }
  console.log("gear contact ok");
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
