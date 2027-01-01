/* Story map, encounter, and Case File dogs draw as Bear or Kenai.
   Saved species ids and names stay the same. */
const http = require("http");
const fs = require("fs");
const path = require("path");
const assert = require("assert");

const root = path.join(__dirname, "..");
const chrome = process.env.CHROME || "/usr/local/bin/google-chrome";
const puppeteer = require("/tmp/node_modules/puppeteer-core");
const shotDir = process.env.SHOT_DIR || "/opt/cursor/artifacts/pr-b-story";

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
  fs.mkdirSync(shotDir, { recursive: true });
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
      await page.goto(origin + "/?v=storydogs", { waitUntil: "domcontentloaded", timeout: 60000 });
      await page.waitForFunction(() => window.World14 && World14.SP && window.__storyLook && window.__art80 && __art80.img.bearA && __art80.img.bearA.complete && __art80.img.kenaiA && __art80.img.kenaiA.complete, { timeout: 20000 });

      const mapped = await page.evaluate(() => {
        const looks = World14.SP.map((sp) => ({ id: sp.id, n: sp.n, look: __storyLook(sp) }));
        const bad = looks.filter((row) => row.look !== "bear" && row.look !== "kenai");
        const ids = looks.map((row) => row.id);
        return { count: looks.length, bad, ids, names: looks.map((row) => row.n), looks: [...new Set(looks.map((row) => row.look))] };
      });
      assert.strictEqual(mapped.bad.length, 0, tag + " unmapped species " + JSON.stringify(mapped.bad.slice(0, 5)));
      assert(mapped.count >= 70, tag + " expected the Story species list");
      assert(mapped.looks.includes("bear") && mapped.looks.includes("kenai"), tag + " both Bear and Kenai should appear");

      await page.evaluate(async () => {
        save.cats = ["oreo", "bean", "pepper"];
        save.myCats = [];
        persist();
        setScene("map");
        modal = null;
        await new Promise((r) => setTimeout(r, 400));
        const explore = (btns || []).find((b) => b.w >= 120 && b.y < 80);
        if (explore && explore.fn) explore.fn();
        modal = null;
        if (window.__w14 && __w14.dlg) __w14.dlg = null;
        if (scene === "enc" && __w14.leaveEnc) __w14.leaveEnc("world");
        window.__storyDogsDrawn = [];
        if (scene !== "world") setScene("world");
        const until = Date.now() + 2500;
        while (Date.now() < until && !(window.__storyDogsDrawn || []).length) {
          await new Promise((r) => setTimeout(r, 120));
        }
      });
      const mapDraw = await page.evaluate(() => ({
        scene,
        drawn: (window.__storyDogsDrawn || []).slice(),
        cats: (save.cats || []).slice(),
        names: ["oreo", "bean", "pepper"].map((id) => {
          const sp = World14.SP.find((row) => row.id === id);
          return sp ? sp.n : null;
        })
      }));
      assert(mapDraw.scene === "world" || mapDraw.scene === "map", tag + " story scene " + mapDraw.scene);
      assert(mapDraw.drawn.length > 0, tag + " map drew no Story dogs");
      assert(mapDraw.drawn.every((row) => row.look === "bear" || row.look === "kenai"), tag + " map drew a non Bear/Kenai dog");
      assert.deepStrictEqual(mapDraw.cats, ["oreo", "bean", "pepper"], tag + " saved ids changed");
      assert(mapDraw.names.every(Boolean), tag + " species names missing: " + mapDraw.names.join(","));
      await page.screenshot({ path: path.join(shotDir, tag + "-map.png") });

      await page.evaluate(async () => {
        window.__storyDogsDrawn = [];
        const sp = World14.SP.find((row) => row.id === "oreo") || World14.SP[0];
        if (window.__w14 && typeof __w14.startEnc === "function") __w14.startEnc(sp);
        else if (window.World14T && World14T.startEnc) World14T.startEnc(sp);
        else setScene("enc");
        await new Promise((r) => setTimeout(r, 500));
      });
      const enc = await page.evaluate(() => ({
        scene,
        drawn: (window.__storyDogsDrawn || []).slice()
      }));
      assert.strictEqual(enc.scene, "enc", tag + " encounter did not open: " + enc.scene);
      assert(enc.drawn.length > 0, tag + " encounter drew no dog");
      assert(enc.drawn.every((row) => row.look === "bear" || row.look === "kenai"), tag + " encounter dog was not Bear or Kenai");
      await page.screenshot({ path: path.join(shotDir, tag + "-enc.png") });

      await page.evaluate(async () => {
        if (window.__w14 && __w14.leaveEnc) __w14.leaveEnc("world");
        window.__storyDogsDrawn = [];
        save.w14 = save.w14 || {};
        save.w14.cases = save.w14.cases || {};
        save.w14.cases[0] = { st: "open", cl: {} };
        if (window.__w14) __w14.menu = "caseFile0";
        await new Promise((r) => setTimeout(r, 500));
      });
      const file = await page.evaluate(() => ({
        menu: window.__w14 && __w14.menu,
        drawn: (window.__storyDogsDrawn || []).slice()
      }));
      assert(String(file.menu || "").startsWith("caseFile"), tag + " Case File did not open: " + file.menu);
      assert(file.drawn.some((row) => String(row.id || "").startsWith("case_")), tag + " Case File did not draw its dog");
      assert(file.drawn.every((row) => row.look === "bear" || row.look === "kenai"), tag + " Case File dog was not Bear or Kenai");
      await page.screenshot({ path: path.join(shotDir, tag + "-case.png") });

      await page.reload({ waitUntil: "domcontentloaded" });
      await page.waitForFunction(() => typeof persist === "function" && window.World14, { timeout: 20000 });
      const loaded = await page.evaluate(() => ({
        cats: (save.cats || []).slice(),
        names: ["oreo", "bean", "pepper"].map((id) => {
          const sp = World14.SP.find((row) => row.id === id);
          return sp ? sp.n : null;
        })
      }));
      assert.deepStrictEqual(loaded.cats, ["oreo", "bean", "pepper"], tag + " save/load lost species ids");
      assert.deepStrictEqual(loaded.names, mapDraw.names, tag + " save/load changed species names");
      assert.deepStrictEqual(errors, [], tag + " page errors: " + errors.join(" | "));
      await page.close();
      console.log(tag, "story dogs", mapped.count, "species, map", mapDraw.drawn.length, "draws");
    }
    console.log("story dogs ok");
  } finally {
    await browser.close();
    server.close();
  }
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
