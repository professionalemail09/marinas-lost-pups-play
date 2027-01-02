/* Displayed dog names stay Bear or Kenai. Zoomies sock text matches the goal,
   and score popups stay off each other and off the dog. */
const http = require("http");
const fs = require("fs");
const path = require("path");
const assert = require("assert");

const root = path.join(__dirname, "..");
const chrome = process.env.CHROME || "/usr/local/bin/google-chrome";
const puppeteer = require("/tmp/node_modules/puppeteer-core");

const DOG_NAMES = JSON.parse(fs.readFileSync(path.join(__dirname, "dog-name-originals.json"), "utf8"));

const ALLOWED_EXACT = new Set([
  "Shelter names:BUDDY,LUNA,MAX,DAISY",
  "Pup names for black dogs:SHADOW,DUSK,COAL,INK"
]);

function jsStrings(src) {
  const out = [];
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    if (c === "/" && src[i + 1] === "/") { while (i < src.length && src[i] !== "\n") i++; continue; }
    if (c === "/" && src[i + 1] === "*") { i += 2; while (i < src.length && !(src[i] === "*" && src[i + 1] === "/")) i++; i += 2; continue; }
    if (c === '"' || c === "'" || c === "`") {
      const q = c;
      const start = i;
      const before = src.slice(Math.max(0, i - 96), i);
      i++;
      let s = "";
      while (i < src.length) {
        if (src[i] === "\\") { s += src[i + 1] || ""; i += 2; continue; }
        if (src[i] === q) { i++; break; }
        s += src[i++];
      }
      const after = src.slice(i, i + 16);
      out.push({ s, before, after, start });
      continue;
    }
    if (c === "/" && src[i + 1] !== "/" && src[i + 1] !== "*") {
      const before = src.slice(Math.max(0, i - 12), i);
      if (/[=(:,!&|?{};\[]\s*$/.test(before) || /return\s*$/.test(before)) {
        i++;
        while (i < src.length) {
          if (src[i] === "\\") { i += 2; continue; }
          if (src[i] === "[") { i++; while (i < src.length && src[i] !== "]") { if (src[i] === "\\") i++; i++; } }
          if (src[i] === "/") { i++; while (i < src.length && /[a-z]/i.test(src[i])) i++; break; }
          i++;
        }
        continue;
      }
    }
    i++;
  }
  return out;
}

function displayArg(entry) {
  const before = entry.before || "";
  return /(?:^|[^A-Za-z0-9_$])(?:txt|toast|button|wrap|header|fillText|strokeText)\s*\([^)]*$/.test(before)
    || /"?(?:line|text|tip|title|msg)"?\s*:\s*$/.test(before);
}

function balancedEnd(src, openAt, openCh, closeCh) {
  let depth = 0;
  let quote = null;
  for (let i = openAt; i < src.length; i++) {
    const c = src[i];
    if (quote) {
      if (c === "\\") { i++; continue; }
      if (c === quote) quote = null;
      continue;
    }
    if (c === '"' || c === "'" || c === "`") { quote = c; continue; }
    if (c === openCh) depth++;
    else if (c === closeCh) {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

const rangeCache = new Map();

function rangeFrom(src, marker, openCh, closeCh) {
  let byMarker = rangeCache.get(src);
  if (!byMarker) {
    byMarker = new Map();
    rangeCache.set(src, byMarker);
  }
  if (byMarker.has(marker)) return byMarker.get(marker);
  const at = src.indexOf(marker);
  let range = null;
  if (at >= 0) {
    const openAt = src.indexOf(openCh, at);
    const end = openAt < 0 ? -1 : balancedEnd(src, openAt, openCh, closeCh);
    if (end >= 0) range = [openAt, end];
  }
  byMarker.set(marker, range);
  return range;
}

function inRange(entry, range) {
  return !!(range && entry.start >= range[0] && entry.start <= range[1]);
}

function internalId(entry) {
  if (displayArg(entry)) return false;
  const s = entry.s;
  if (/^[a-z0-9_./-]+\.(?:webp|png|jpg|jpeg|js|json|woff2)$/.test(s)) return true;
  if (/^#[0-9a-fA-F]{3,8}$/.test(s)) return true;
  if (/^\s*:/.test(entry.after) && /^[a-z][a-z0-9_]*$/.test(s)) return true;
  if (/"?(?:id|outcome|mode|wild|src|file|kind|slot|key|item|pat|icon|sprite)"?\s*:\s*$/.test(entry.before) && /^[a-z0-9_./-]+$/.test(s)) return true;
  if (/(?:case|===|!==|==)\s*$/.test(entry.before) && /^[a-z0-9_]+$/.test(s)) return true;
  if (/"item"\s*,\s*$/.test(entry.before) && /^[a-z0-9_]+$/.test(s)) return true;
  if (/"#[0-9a-fA-F]{3,8}"\s*,\s*$/.test(entry.before) && /^[a-z][a-z0-9_]*$/.test(s)) return true;
  if (/(?:bark|drops\.push)\(\s*$/.test(entry.before) && /^[a-z][a-z0-9_]*$/.test(s)) return true;
  if (/[,[]\s*$/.test(entry.before) && /^[a-z][a-z0-9_]*$/.test(s) && /^,"[A-Z]/.test(entry.after)) return true;
  return false;
}

function placeRecord(entry) {
  if (displayArg(entry)) return false;
  const src = entry.src || "";
  if (!src || entry.start == null) return false;
  return [
    rangeFrom(src, "MLP_GEO=", "[", "]"),
    rangeFrom(src, 'p=[{n:"Acadia"', "[", "]"),
    rangeFrom(src, 'new Set(["Yellowstone"', "[", "]"),
    rangeFrom(src, "MLP_TOURCLUES=", "[", "]")
  ].some((range) => inRange(entry, range));
}

function wordList(entry) {
  if (displayArg(entry) || !/^[a-z]+$/.test(entry.s)) return false;
  return inRange(entry, rangeFrom(entry.src || "", "window.MLP_FRAZZLE=", "{", "}"));
}

function triviaSource(entry) {
  if (entry.file === "data/trivia/famous-dogs.json") return true;
  if (displayArg(entry)) return false;
  return inRange(entry, rangeFrom(entry.src || "", '[{name:"Board A"', "[", "]"));
}

function allowedCategory(entry, s, raw) {
  if (!ALLOWED_EXACT.has(s) && !ALLOWED_EXACT.has(raw.trim())) return false;
  const src = entry.src || "";
  if (!src.includes("Canyons:GRAND,COPPER,FISH RIVER,COLCA")) return false;
  const shelter = src.indexOf("Shelter names:BUDDY,LUNA,MAX,DAISY");
  const pups = src.indexOf("Pup names for black dogs:SHADOW,DUSK,COAL,INK");
  if (shelter < 0 || pups < 0 || entry.start == null) return false;
  const start = Math.min(shelter, pups);
  const end = Math.max(shelter + "Shelter names:BUDDY,LUNA,MAX,DAISY".length, pups + "Pup names for black dogs:SHADOW,DUSK,COAL,INK".length);
  return entry.start <= end && entry.start + raw.length >= start;
}

function scanEntries(entries, label) {
  const names = DOG_NAMES.slice().sort((a, b) => b.length - a.length || a.localeCompare(b));
  const hits = [];
  for (const entry of entries) {
    const raw = typeof entry === "string" ? entry : entry.s;
    const parts = raw.split(/[|\n]/);
    for (const part of parts) {
      const s = part.trim();
      if (!s) continue;
      if (typeof entry !== "string" && allowedCategory(entry, s, raw)) continue;
      if (typeof entry !== "string" && triviaSource(entry)) continue;
      if (typeof entry !== "string" && internalId(entry) && s === entry.s) continue;
      if (typeof entry !== "string" && placeRecord(entry) && s === entry.s) continue;
      if (typeof entry !== "string" && wordList(entry) && s === entry.s) continue;
      for (const name of names) {
        const re = new RegExp("(^|[^A-Za-z0-9])" + name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "([^A-Za-z0-9]|$)", "i");
        if (re.test(s)) { hits.push(label + ": " + name + " in " + s.slice(0, 120)); break; }
      }
    }
  }
  return hits;
}

function scanSource(src, label, file) {
  const entries = jsStrings(src).map((entry) => Object.assign(entry, { src, file: file || label }));
  return scanEntries(entries, label);
}

function scanStatic() {
  const files = [
    "app.v0-6-0.js", "host-lines.js", "content.json", "manifest.json",
    "assets/characters/80s/manifest.json", "assets/characters/80s/gear/meta.json", "assets/characters/80s/gear/meta.js",
    "data/trivia/famous-dogs.json"
  ];
  const hits = [];
  for (const file of files) {
    const src = fs.readFileSync(path.join(root, file), "utf8");
    hits.push(...scanSource(src, file, file));
  }
  assert.deepStrictEqual(hits, [], "static dog-name scan: " + hits.slice(0, 12).join(" | "));

  const fixtures = [
    ['txt("inky")', 'txt("inky")'],
    ['txt({n:"Inky is here"}.n)', 'txt({n:"Inky is here"}.n)'],
    ['txt("Rex")', 'txt("Rex")'],
    ['txt("Max met Inky")', 'txt("Max met Inky")'],
    ['lowercase display array', 'const lines=["inky","spot"];'],
    ['toast with a banned name', 'toast("Inky arrived!")']
  ];
  for (const [name, src] of fixtures) {
    const planted = scanSource(src, "planted", "planted.js");
    assert(planted.length > 0, "planted source " + name + " must fail the scan");
  }
  const app = fs.readFileSync(path.join(root, "app.v0-6-0.js"), "utf8");
  const allowed = scanSource(app, "allowed", "app.v0-6-0.js");
  assert.deepStrictEqual(allowed, [], "exact allowed trivia and word categories must pass: " + allowed.join(" | "));
  const famous = scanSource(fs.readFileSync(path.join(root, "data/trivia/famous-dogs.json"), "utf8"), "famous", "data/trivia/famous-dogs.json");
  assert.deepStrictEqual(famous, [], "famous-dogs.json trivia must pass: " + famous.join(" | "));
}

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

function namedDog(text) {
  const shown = String(text || "");
  if (shown === "Shelter names:BUDDY,LUNA,MAX,DAISY" || shown === "Pup names for black dogs:SHADOW,DUSK,COAL,INK") return null;
  for (const name of DOG_NAMES) {
    const re = new RegExp("(^|[^A-Za-z0-9])" + name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "([^A-Za-z0-9]|$)", "i");
    if (re.test(shown)) return name;
  }
  return null;
}

function overlaps(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

(async () => {
  scanStatic();
  const server = await serve();
  const origin = "http://127.0.0.1:" + server.address().port;
  const browser = await puppeteer.launch({
    executablePath: chrome,
    headless: "new",
    args: ["--no-sandbox", "--disable-dev-shm-usage"]
  });
  try {
    for (const [w, h, tag] of [[360, 700, "360x700"], [412, 915, "412x915"]]) {
      const page = await browser.newPage();
      const errors = [];
      page.on("pageerror", (err) => errors.push(String(err)));
      await page.setViewport({ width: w, height: h, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
      await page.goto(origin + "/?v=dognames", { waitUntil: "domcontentloaded", timeout: 60000 });
      await page.waitForFunction(() => typeof setScene === "function" && window.World14 && window.__dogName, { timeout: 20000 });

      const seen = await page.evaluate(async () => {
        const lines = [];
        const proto = CanvasRenderingContext2D.prototype;
        const fill = proto.fillText;
        const stroke = proto.strokeText;
        proto.fillText = function (s) {
          const raw = String(s);
          lines.push(window.MLP && MLP.mapText ? MLP.mapText(raw) : raw);
          return fill.apply(this, arguments);
        };
        proto.strokeText = function (s) {
          const raw = String(s);
          lines.push(window.MLP && MLP.mapText ? MLP.mapText(raw) : raw);
          return stroke.apply(this, arguments);
        };
        const pause = (ms) => new Promise((r) => setTimeout(r, ms));
        const snap = async () => { await pause(280); };

        save.myCats = [
          { id: "w_pepper_rescued1", name: "Pepper", breed: "Pepper", pat: "spots", c1: "#9aa3b8", wild: "pepper" },
          { id: "w_oreo_rescued1", name: "Oreo", breed: "Oreo", pat: "spots", c1: "#2b2b2e", wild: "oreo" },
          { id: "w_bean_rescued1", name: "Bean", breed: "Bean", pat: "solid", c1: "#c4a574", wild: "bean" }
        ];
        save.cats = ["oreo", "bean", "pepper", "biscuit"];
        save.activeCat = "w_pepper_rescued1";
        persist();
        const lead = typeof leadName === "function" ? leadName() : null;
        setScene("modes"); modal = null; await snap();
        setScene("wardrobe"); modal = null; await snap();
        setScene("cats"); modal = null; await snap();
        if (typeof startDuel === "function") {
          startDuel("shapes"); await snap();
          startDuel("flagfetch"); await snap();
        }

        setScene("map"); modal = null; await pause(360);
        const explore = (btns || []).find((b) => b.w >= 120 && b.y < 80);
        if (explore && explore.fn) explore.fn();
        modal = null;
        if (window.__w14 && __w14.dlg) __w14.dlg = null;
        await snap();

        const ids = ["mochi", "oreo", "bean", "fudge"];
        for (const id of ids) {
          const sp = World14.SP.find((row) => row.id === id) || World14.SP[0];
          if (window.__w14 && __w14.startEnc) __w14.startEnc(sp);
          await snap();
          if (window.__w14 && __w14.leaveEnc) __w14.leaveEnc("world");
          await pause(200);
        }

        const kenaiSp = World14.SP.find((row) => __storyLook(row) === "kenai") || World14.SP[1];
        if (window.__w14 && __w14.startEnc) __w14.startEnc(kenaiSp);
        if (window.World14T && World14T.secure) World14T.secure();
        await pause(420);
        const kenaiZoom = { name: G && G.L && G.L.name, tip: G && G.L && G.L.tip, goal: G && G.L && G.L.goal, look: __storyLook(kenaiSp) };
        if (window.__w14 && __w14.leaveEnc) __w14.leaveEnc("world");
        await pause(200);

        const sp = World14.SP.find((row) => row.id === "mochi") || World14.SP[0];
        if (window.__w14 && __w14.startEnc) __w14.startEnc(sp);
        if (window.World14T && World14T.secure) World14T.secure();
        await pause(500);
        if (typeof floatTxt === "function" && G && G.zm && G.zm.dog) {
          floatTxt(G.zm.dog.x, G.zm.dog.y - 24, "Sock! +33", "#1d4f7a");
          floatTxt(G.zm.dog.x, G.zm.dog.y - 20, "Crash! +16", "#7a4a1a");
        }
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        const zoom = {
          name: G && G.L && G.L.name,
          tip: G && G.L && G.L.tip,
          goal: G && G.L && G.L.goal,
          look: sp && __storyLook(sp),
          drawn: (window.__storyDogsDrawn || []).slice(-1)[0] || null,
          dog: window.__zoomDogBox || null,
          dogs: (window.__zoomDogBoxes || []).slice(),
          floaters: (window.__floaterBoxes || []).slice()
        };

        save.w14 = save.w14 || {};
        save.w14.cases = save.w14.cases || {};
        save.w14.cases[0] = { st: "open", cl: {} };
        if (window.__w14) __w14.menu = "caseFile0";
        setScene("world");
        await snap();

        proto.fillText = fill;
        proto.strokeText = stroke;
        setScene("modes");
        toasts.length = 0;
        toastQ.length = 0;
        toast("Carry one"); toast("Carry two"); toast("Carry three"); toast("Carry four");
        const carriedBefore = toasts.length;
        const encSp = World14.SP.find((row) => row.id === "oreo") || World14.SP[0];
        if (window.__w14 && __w14.startEnc) __w14.startEnc(encSp);
        const carried = { scene, visible: toasts.map((row) => row.s), queued: toastQ.map((row) => row.s) };
        for (let i = 0; i < 8; i++) toast("Extra " + i);
        const queue = { visible: toasts.length, queued: toastQ.map((row) => row.s) };

        proto.fillText = fill;
        proto.strokeText = stroke;
        return { lines: [...new Set(lines)], zoom, kenaiZoom, lead, carriedBefore, carried, queue, species: World14.SP.map((row) => row.n), cases: World14.CASES.map((row) => row.n) };
      });

      assert(seen.lead === "Bear" || seen.lead === "Kenai", tag + " lead name " + seen.lead);
      assert(seen.carriedBefore === 4, tag + " carried toast setup " + seen.carriedBefore);
      assert(seen.carried.scene === "enc", tag + " carried toasts left encounter");
      assert(seen.carried.visible.length <= 3, tag + " carried toasts stayed visible: " + seen.carried.visible.join(" | "));
      assert(seen.carried.queued.includes("Carry four"), tag + " carried toast was not queued: " + seen.carried.queued.join(" | "));
      assert(seen.queue.visible <= 3, tag + " encounter showed " + seen.queue.visible + " toasts");
      assert(seen.queue.queued.length <= 5, tag + " toast queue grew to " + seen.queue.queued.length);
      assert(!seen.queue.queued.includes("Carry four"), tag + " toast queue kept the oldest entry");
      assert(seen.species.every((name) => name === "Bear" || name === "Kenai"), tag + " species names " + seen.species.join(","));
      assert(seen.cases.every((name) => name === "Bear" || name === "Kenai"), tag + " case names " + seen.cases.join(","));
      const bad = [];
      for (const line of seen.lines) {
        const hit = namedDog(line);
        if (hit) bad.push(hit + ": " + line);
      }
      assert.deepStrictEqual(bad, [], tag + " displayed a dog other than Bear or Kenai: " + bad.slice(0, 8).join(" | "));

      const zoom = seen.zoom;
      assert(zoom.goal > 0, tag + " zoomies goal missing");
      assert(new RegExp("grab " + zoom.goal + " socks").test(zoom.tip || ""), tag + " tip does not match goal " + zoom.goal + ": " + zoom.tip);
      assert(zoom.name === "Win over " + (zoom.look === "kenai" ? "Kenai" : "Bear") + "!" || zoom.name === "Zoomies with " + (zoom.look === "kenai" ? "Kenai" : "Bear") + "!", tag + " zoomies title " + zoom.name);
      const kenaiZoom = seen.kenaiZoom || {};
      assert(kenaiZoom.look === "kenai", tag + " expected a Kenai encounter");
      assert(kenaiZoom.name === "Win over Kenai!" || kenaiZoom.name === "Zoomies with Kenai!", tag + " Kenai zoomies title " + kenaiZoom.name);
      assert(new RegExp("grab " + kenaiZoom.goal + " socks with Kenai").test(kenaiZoom.tip || ""), tag + " Kenai tip " + kenaiZoom.tip);
      assert(zoom.drawn && zoom.drawn.look === zoom.look, tag + " zoomies portrait does not match the named dog");
      const pops = (zoom.floaters || []).filter((box) => /Sock!|Crash/.test(box.s));
      assert(pops.length >= 2, tag + " zoomies popups missing");
      const dogs = (zoom.dogs && zoom.dogs.length) ? zoom.dogs : (zoom.dog ? [zoom.dog] : []);
      assert(dogs.length >= 1, tag + " zoomies dog boxes missing");
      for (let i = 0; i < pops.length; i++) {
        for (const dog of dogs) {
          if (overlaps(pops[i], dog)) assert.fail(tag + " popup overlaps a dog: " + pops[i].s);
        }
        for (let j = i + 1; j < pops.length; j++) {
          if (overlaps(pops[i], pops[j])) assert.fail(tag + " popups overlap: " + pops[i].s + " / " + pops[j].s);
        }
      }
      assert.deepStrictEqual(errors, [], tag + " page errors: " + errors.join(" | "));
      await page.close();
      console.log(tag, "dog names ok", seen.lines.length, "strings");
    }
    console.log("dog names ok");
  } finally {
    await browser.close();
    server.close();
  }
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
