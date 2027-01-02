/* My Dogs shows Bear and Kenai only. Saved photo dogs are ignored. */
const http = require("http");
const fs = require("fs");
const path = require("path");
const assert = require("assert");

const root = path.join(__dirname, "..");
const chrome = process.env.CHROME || "/usr/local/bin/google-chrome";
const puppeteer = require("/tmp/node_modules/puppeteer-core");
const shotDir = process.env.SHOT_DIR || "/opt/cursor/artifacts/my-dogs";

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
  const app = fs.readFileSync(path.join(root, "app.v0-6-0.js"), "utf8");
  for (const banned of ["from a photo", "drawMakeCat", "useCatPhoto", "analyzeCat", "pickPhoto", "MK.draft", "Scan My Dog", "FUR_PRESETS"]) {
    assert(!app.includes(banned), "photo-dog scaffolding remains: " + banned);
  }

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
      await page.goto(origin + "/?v=mydogs", { waitUntil: "domcontentloaded", timeout: 60000 });
      await page.waitForFunction(() => typeof setScene === "function" && typeof allCats === "function" && window.__art80 && __art80.img.bearA && __art80.img.bearA.complete, { timeout: 20000 });

      const saved = await page.evaluate(async () => {
        save.myCats = [
          { id: "custom_photo_saved", name: "My Dog", breed: "Photo mix", pat: "spots", c1: "#9aa3b8", c2: "#6f7790", c3: "#fff", eye: "#ffd84a" },
          { id: "w_pepper_rescued1", name: "Pepper", breed: "Pepper", pat: "spots", c1: "#9aa3b8", wild: "pepper" }
        ];
        save.activeCat = "custom_photo_saved";
        persist();
        modal = null;
        setScene("cats");
        const fadeUntil = Date.now() + 800;
        while (Date.now() < fadeUntil && window.__sceneFade && window.__sceneFade.active) {
          await new Promise((r) => setTimeout(r, 40));
        }
        await new Promise((r) => setTimeout(r, 200));
        return {
          scene,
          tiles: allCats().map((tile) => ({ key: tile.key, name: tile.name, type: tile.type })),
          active: typeof activeCat === "function" ? activeCat() : "missing",
          lead: typeof leadName === "function" ? leadName() : null
        };
      });
      assert.strictEqual(saved.scene, "cats", tag + " My Dogs scene " + saved.scene);
      assert.deepStrictEqual(saved.tiles.map((tile) => tile.name), ["Bear", "Kenai"], tag + " tiles " + JSON.stringify(saved.tiles));
      assert.strictEqual(saved.active, null, tag + " saved photo dog stayed active");
      assert.strictEqual(saved.lead, "Bear", tag + " lead name " + saved.lead);
      await page.screenshot({ path: path.join(shotDir, tag + "-mydogs.png") });

      const opened = [];
      for (const name of ["Bear", "Kenai"]) {
        const box = await page.evaluate(async (name) => {
          modal = null;
          await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
          const tiles = allCats();
          const index = tiles.findIndex((row) => row.name === name);
          const a = (W - 52) / 2;
          return { x: 20 + index * (a + 12) + a / 2, y: 136 + 80 };
        }, name);
        const canvas = await page.$("canvas");
        const css = await canvas.boundingBox();
        const scale = await page.evaluate(() => ({ w: W, h: H }));
        await page.mouse.click(css.x + box.x * css.width / scale.w, css.y + box.y * css.height / scale.h);
        await new Promise((r) => setTimeout(r, 160));
        const card = await page.evaluate(() => ({ modal, name: statSel && statSel.name }));
        assert.strictEqual(card.modal, "stats", tag + " " + name + " did not open stats");
        assert.strictEqual(card.name, name, tag + " " + name + " opened " + card.name);
        opened.push(card.name);
        await page.evaluate(() => { modal = null; });
      }
      assert.deepStrictEqual(opened, ["Bear", "Kenai"], tag + " stat cards " + opened.join(","));
      await page.evaluate(() => {
        statSel = allCats()[1];
        modal = "stats";
      });
      await new Promise((r) => setTimeout(r, 120));
      await page.screenshot({ path: path.join(shotDir, tag + "-kenai-stats.png") });

      await page.reload({ waitUntil: "domcontentloaded" });
      await page.waitForFunction(() => typeof setScene === "function" && typeof allCats === "function", { timeout: 20000 });
      const reloaded = await page.evaluate(async () => {
        setScene("cats");
        await new Promise((r) => setTimeout(r, 240));
        return {
          scene,
          names: allCats().map((tile) => tile.name),
          ids: (save.myCats || []).map((row) => row.id)
        };
      });
      assert.strictEqual(reloaded.scene, "cats", tag + " reload left My Dogs");
      assert.deepStrictEqual(reloaded.names, ["Bear", "Kenai"], tag + " reload tiles " + reloaded.names.join(","));
      assert(reloaded.ids.includes("custom_photo_saved"), tag + " reload dropped the saved photo dog instead of ignoring it");
      assert.deepStrictEqual(errors, [], tag + " page errors: " + errors.join(" | "));
      await page.close();
      console.log(tag, "my dogs ok");
    }
    console.log("my dogs ok");
  } finally {
    await browser.close();
    server.close();
  }
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
