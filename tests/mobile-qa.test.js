/* Fast mobile smoke + screenshot QA at 360x700 and 412x915.
   Flagship modes: home/menu, World Sniff, Shape Sniffer, Flag Fetch,
   Story, Wardrobe, and The Button. Fails on console/page errors,
   overflow, blank canvases, sibling hitbox collisions, or a scene
   that did not open. Nested and duplicate hitboxes are ignored. */
const http = require("http");
const fs = require("fs");
const path = require("path");
const assert = require("assert");

const root = path.join(__dirname, "..");
const chrome = process.env.CHROME || "/usr/local/bin/google-chrome";
const puppeteer = require("/tmp/node_modules/puppeteer-core");
const shotDir = process.env.SHOT_DIR || "/opt/cursor/artifacts/mobile-qa";

const VIEWPORTS = [
  [360, 700, "360x700"],
  [412, 915, "412x915"]
];

const SCREENS = [
  { id: "home", label: "Home" },
  { id: "worldsniff", label: "World Sniff" },
  { id: "shapes", label: "Shape Sniffer" },
  { id: "flagfetch", label: "Flag Fetch" },
  { id: "story", label: "Story" },
  { id: "encounter", label: "Encounter" },
  { id: "wardrobe", label: "Wardrobe" },
  { id: "button", label: "The Button" }
];

function serve() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const url = req.url.split("?")[0];
      const file = path.join(root, url === "/" ? "index.html" : decodeURIComponent(url.replace(/^\/+/, "")));
      if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
        res.writeHead(404); res.end(); return;
      }
      const ext = path.extname(file);
      const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".json": "application/json", ".css": "text/css", ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".md": "text/plain; charset=utf-8" };
      res.setHeader("Content-Type", types[ext] || "application/octet-stream");
      res.setHeader("Cache-Control", "no-store");
      res.end(fs.readFileSync(file));
    });
    server.listen(0, "127.0.0.1", () => resolve(server));
  });
}

async function openScreen(page, id) {
  const opened = await page.evaluate(async (id) => {
    modal = null;
    scrollOff = 0;
    window.__inStory = 0;
    try {
      if (id === "home") setScene("modes");
      else if (id === "wardrobe") setScene("wardrobe");
      else if (id === "story") setScene("map");
      else if (id === "encounter") {
        setScene("map");
      }
      else if (id === "worldsniff" || id === "flagfetch" || id === "shapes" || id === "button") startDuel(id);
      else startMode(id);
    } catch (e) {
      return { err: String(e && e.message || e) };
    }
    if (id !== "story") modal = null;
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    await new Promise((r) => setTimeout(r, id === "story" || id === "encounter" ? 2400 : 360));
    const fadeUntil = Date.now() + 800;
    while (Date.now() < fadeUntil && window.__sceneFade && window.__sceneFade.active) {
      await new Promise((r) => setTimeout(r, 40));
    }
    return { err: null, scene, modal };
  }, id);
  if (opened.err) return opened;
  if (id === "encounter") {
    await page.evaluate(async () => {
      const explore = (btns || []).find((b) => b.w >= 120 && b.y < 80);
      if (explore && explore.fn) explore.fn();
      modal = null;
      if (window.__w14 && __w14.dlg) __w14.dlg = null;
      const sp = window.World14 && World14.SP && (World14.SP.find((row) => row.id === "pepper") || World14.SP[0]);
      if (window.__w14 && typeof __w14.startEnc === "function" && sp) __w14.startEnc(sp);
      else setScene("enc");
      toast("Curious dogs love toys and new things. Bold is fine.", "#1B4F3C");
      toast("A wild Pepper appeared!", "#1B4F3C");
      window.__qaText = [];
      if (!window.__qaTextHooked) {
        const proto = CanvasRenderingContext2D.prototype;
        const fill = proto.fillText;
        proto.fillText = function (s, x, y) {
          (window.__qaText || (window.__qaText = [])).push({ s: String(s), fill: String(this.fillStyle), x, y });
          return fill.apply(this, arguments);
        };
        window.__qaTextHooked = true;
      }
      const fadeUntil = Date.now() + 800;
      while (Date.now() < fadeUntil && window.__sceneFade && window.__sceneFade.active) {
        await new Promise((r) => setTimeout(r, 40));
      }
      await new Promise((r) => setTimeout(r, 360));
    });
  }
  if (id === "story") {
    await page.evaluate(async () => {
      const explore = (btns || []).find((b) => b.w >= 120 && b.y < 80);
      if (explore && explore.fn) explore.fn();
      else modal = null;
      await new Promise((r) => setTimeout(r, 350));
      if (window.__w14 && __w14.dlg) __w14.dlg = null;
      modal = null;
      if (scene === "enc") {
        if (window.__w14 && typeof __w14.leaveEnc === "function") __w14.leaveEnc("world");
        else setScene("world");
      }
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      await new Promise((r) => setTimeout(r, 360));
      if (scene === "enc") {
        if (window.__w14 && typeof __w14.leaveEnc === "function") __w14.leaveEnc("world");
        else setScene("world");
        await new Promise((r) => setTimeout(r, 360));
      }
      const fadeUntil = Date.now() + 800;
      while (Date.now() < fadeUntil && window.__sceneFade && window.__sceneFade.active) {
        await new Promise((r) => setTimeout(r, 40));
      }
    });
  }
  return page.evaluate(() => {
    const canvas = document.getElementById("c");
    const ctx = canvas.getContext("2d");
    const w = canvas.width, h = canvas.height;
    const sample = ctx.getImageData(0, 0, w, h).data;
    let nonzero = 0;
    for (let i = 0; i < sample.length; i += 64) {
      if (sample[i] || sample[i + 1] || sample[i + 2]) nonzero++;
    }
    const boxes = (btns || []).filter((b) => b.fn && b.w > 8 && b.h > 8).map((b) => ({
      x: b.x, y: b.y, w: b.w, h: b.h, label: b.label || ""
    }));
    return {
      err: null,
      scene,
      modal,
      inStory: !!window.__inStory,
      duel: typeof D !== "undefined" && D && D.id,
      scroll: document.documentElement.scrollWidth - window.innerWidth,
      canvasCss: { w: canvas.clientWidth, h: canvas.clientHeight },
      inner: { w: window.innerWidth, h: window.innerHeight },
      painted: nonzero,
      boxes,
      toastBoxes: (window.__toastBoxes || []).slice(),
      hint: scene === "enc" ? { x: 14, y: 168, w: W - 28, h: 24 } : null,
      texts: (window.__qaText || []).slice(-80)
    };
  });
}

function lin(c) {
  c /= 255;
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}
function lumRgb(r, g, b) {
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}
function parseColor(fill) {
  const s = String(fill || "").trim();
  if (s[0] === "#" && (s.length === 7 || s.length === 4)) {
    const hex = s.length === 4 ? "#" + s[1] + s[1] + s[2] + s[2] + s[3] + s[3] : s;
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  const m = s.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
  return m ? [+m[1], +m[2], +m[3]] : null;
}
function contrastRgb(a, b) {
  const L1 = lumRgb(a[0], a[1], a[2]), L2 = lumRgb(b[0], b[1], b[2]);
  const hi = Math.max(L1, L2), lo = Math.min(L1, L2);
  return (hi + 0.05) / (lo + 0.05);
}

function overlaps(a, b) {
  const pad = 1;
  return a.x + pad < b.x + b.w && a.x + a.w > b.x + pad && a.y + pad < b.y + b.h && a.y + a.h > b.y + pad;
}

function area(box) {
  return Math.max(0, box.w) * Math.max(0, box.h);
}

function intersectArea(a, b) {
  const x = Math.max(a.x, b.x);
  const y = Math.max(a.y, b.y);
  const r = Math.min(a.x + a.w, b.x + b.w);
  const btm = Math.min(a.y + a.h, b.y + b.h);
  return Math.max(0, r - x) * Math.max(0, btm - y);
}

function contains(outer, inner) {
  const pad = 1.5;
  return inner.x >= outer.x - pad && inner.y >= outer.y - pad &&
    inner.x + inner.w <= outer.x + outer.w + pad &&
    inner.y + inner.h <= outer.y + outer.h + pad;
}

function sameControl(a, b) {
  const minA = Math.min(area(a), area(b));
  const maxA = Math.max(area(a), area(b));
  if (minA <= 0) return false;
  return intersectArea(a, b) / minA >= 0.82 && maxA / minA <= 1.45;
}

function siblingCollision(a, b) {
  if (!overlaps(a, b)) return false;
  if (contains(a, b) || contains(b, a)) return false;
  if (sameControl(a, b)) return false;
  return true;
}

function boxLabel(box, index) {
  const name = box.label || ("#" + index);
  return name + "@" + Math.round(box.x) + "," + Math.round(box.y) + " " + Math.round(box.w) + "x" + Math.round(box.h);
}

(async () => {
  fs.mkdirSync(shotDir, { recursive: true });
  const server = await serve();
  const origin = "http://127.0.0.1:" + server.address().port;
  const browser = await puppeteer.launch({
    executablePath: chrome,
    headless: "new",
    args: ["--no-sandbox", "--disable-dev-shm-usage"]
  });
  const failures = [];
  const shots = [];
  try {
    for (const [vw, vh, tag] of VIEWPORTS) {
      const context = await browser.createBrowserContext();
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", (err) => errors.push(tag + " pageerror " + err));
      page.on("console", (msg) => {
        if (msg.type() === "error") errors.push(tag + " console " + msg.text());
      });
      await page.setViewport({ width: vw, height: vh, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
      await page.goto(origin + "/?v=mobileqa", { waitUntil: "domcontentloaded", timeout: 60000 });
      await page.evaluate(async () => {
        try { localStorage.clear(); } catch (e) {}
        const rs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(rs.map((r) => r.unregister()));
      });
      await page.reload({ waitUntil: "domcontentloaded" });
      await page.waitForFunction(() => typeof setScene === "function" && typeof startMode === "function" && typeof MODES !== "undefined", { timeout: 20000 });
      await new Promise((r) => setTimeout(r, 400));

      for (const screen of SCREENS) {
        const result = await openScreen(page, screen.id);
        const file = path.join(shotDir, tag + "-" + screen.id + ".png");
        await page.screenshot({ path: file, fullPage: false });
        shots.push(file);
        if (result.err) failures.push(tag + " " + screen.id + " threw " + result.err);
        if (result.scroll > 1) failures.push(tag + " " + screen.id + " overflow " + result.scroll);
        if (result.painted < 20) failures.push(tag + " " + screen.id + " canvas looks blank");
        if (Math.abs(result.canvasCss.w - vw) > 2 || Math.abs(result.canvasCss.h - vh) > 2) {
          failures.push(tag + " " + screen.id + " canvas " + result.canvasCss.w + "x" + result.canvasCss.h + " != viewport");
        }
        if (screen.id === "home" && result.scene !== "modes") failures.push(tag + " home scene " + result.scene);
        if (screen.id === "wardrobe" && result.scene !== "wardrobe") failures.push(tag + " wardrobe scene " + result.scene);
        if (screen.id === "story" && result.scene !== "map" && result.scene !== "world") failures.push(tag + " story scene " + result.scene);
        if (screen.id === "story" && result.modal) failures.push(tag + " story still showing modal " + result.modal);
        if (screen.id === "encounter" && result.scene !== "enc") failures.push(tag + " encounter scene " + result.scene);
        if (screen.id === "encounter") {
          const hint = result.hint;
          for (const toast of result.toastBoxes || []) {
            if (hint && siblingCollision(toast, hint)) {
              failures.push(tag + " encounter toast overlaps hint " + (toast.s || ""));
            }
          }
          const secondary = (result.texts || []).filter((row) => /loves|\?\?\?|Common|Uncommon|Rare|Epic|Sassy|Playful|Shy|Lazy/.test(row.s));
          if (!secondary.length) failures.push(tag + " encounter secondary text missing");
          for (const row of secondary) {
            const rgb = parseColor(row.fill);
            if (!rgb) {
              failures.push(tag + " encounter text color unreadable " + row.s + " " + row.fill);
              continue;
            }
            const onWhite = contrastRgb(rgb, [255, 255, 255]);
            const onPanel = contrastRgb(rgb, [242, 246, 240]);
            if (onWhite < 4.5 || onPanel < 4.5) {
              failures.push(tag + " encounter contrast " + row.s + " " + row.fill + " " + onWhite.toFixed(2));
            }
          }
        }
        {
          const boxes = result.boxes || [];
          for (let i = 0; i < boxes.length; i++) {
            for (let j = i + 1; j < boxes.length; j++) {
              if (siblingCollision(boxes[i], boxes[j])) {
                failures.push(tag + " " + screen.id + " buttons overlap " + boxLabel(boxes[i], i) + " / " + boxLabel(boxes[j], j));
              }
            }
          }
        }
        if (["worldsniff", "flagfetch", "shapes", "button"].includes(screen.id) && result.scene !== "duel") {
          failures.push(tag + " " + screen.id + " scene " + result.scene);
        }
        if (["worldsniff", "flagfetch", "shapes", "button"].includes(screen.id) && result.duel !== screen.id) {
          failures.push(tag + " " + screen.id + " opened duel " + result.duel);
        }
        const st = fs.statSync(file);
        if (st.size < 4000) failures.push(tag + " " + screen.id + " screenshot too small");
        console.log(tag, screen.label, result.scene, "shot", path.basename(file));
      }

      const realErrors = errors.filter((e) => !/net::ERR_|Failed to load resource/.test(e));
      if (realErrors.length) failures.push(realErrors.join(" | "));
      await context.close();
    }
    assert.strictEqual(failures.length, 0, failures.join("\n"));
    console.log("mobile qa ok", shots.length, "screenshots in", shotDir);
  } finally {
    await browser.close();
    server.close();
  }
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
