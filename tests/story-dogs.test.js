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
        const fadeUntil = Date.now() + 800;
        while (Date.now() < fadeUntil && window.__sceneFade && window.__sceneFade.active) {
          await new Promise((r) => setTimeout(r, 40));
        }
        await new Promise((r) => setTimeout(r, 80));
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
        setScene("world");
        await new Promise((r) => setTimeout(r, 90));
      });
      await page.screenshot({ path: path.join(shotDir, tag + "-map-fade.png") });
      await page.evaluate(async () => {
        const fadeUntil = Date.now() + 800;
        while (Date.now() < fadeUntil && window.__sceneFade && window.__sceneFade.active) {
          await new Promise((r) => setTimeout(r, 40));
        }
      });

      await page.evaluate(async () => {
        window.__storyDogsDrawn = [];
        const sp = World14.SP.find((row) => row.id === "oreo") || World14.SP[0];
        if (window.__w14 && typeof __w14.startEnc === "function") __w14.startEnc(sp);
        else if (window.World14T && World14T.startEnc) World14T.startEnc(sp);
        else setScene("enc");
        const fadeUntil = Date.now() + 800;
        while (Date.now() < fadeUntil && window.__sceneFade && window.__sceneFade.active) {
          await new Promise((r) => setTimeout(r, 40));
        }
        await new Promise((r) => setTimeout(r, 360));
      });
      const enc = await page.evaluate(() => ({
        scene,
        drawn: (window.__storyDogsDrawn || []).slice()
      }));
      assert.strictEqual(enc.scene, "enc", tag + " encounter did not open: " + enc.scene);
      assert(enc.drawn.length > 0, tag + " encounter drew no dog");
      assert(enc.drawn.every((row) => row.look === "bear" || row.look === "kenai"), tag + " encounter dog was not Bear or Kenai");
      await page.screenshot({ path: path.join(shotDir, tag + "-enc.png") });
      const toastClear = await page.evaluate(async () => {
        const tip = { x: 14, y: 168, w: W - 28, h: 24 };
        const hits = (boxes, dog) => {
          const bad = [];
          for (const box of boxes || []) {
            if (box.y < tip.y + tip.h && box.y + box.h > tip.y) bad.push("tip:" + box.s);
            if (dog && box.x < dog.x + dog.w && box.x + box.w > dog.x && box.y < dog.y + dog.h && box.y + box.h > dog.y) bad.push("dog:" + box.s);
          }
          return bad;
        };
        if (window.__w14 && __w14.E) __w14.E.react = 0.5;
        if (typeof toast === "function") {
          toast("Nice and slow.", "#1B4F3C");
          toast("Kenai is watching.", "#1B4F3C");
        }
        const samples = [];
        for (let i = 0; i < 8; i++) {
          await new Promise((r) => requestAnimationFrame(r));
          samples.push({ boxes: (window.__toastBoxes || []).slice(), dog: window.__encDogBox || null, bad: hits(window.__toastBoxes, window.__encDogBox) });
        }
        await new Promise((r) => setTimeout(r, 80));
        const two = { boxes: (window.__toastBoxes || []).slice(), dog: window.__encDogBox || null, bad: hits(window.__toastBoxes, window.__encDogBox) };
        return { samples, two };
      });
      assert(toastClear.two.boxes.length >= 2, tag + " encounter did not keep two toasts");
      assert(toastClear.two.dog, tag + " encounter dog box missing");
      assert.deepStrictEqual(toastClear.two.bad, [], tag + " encounter toasts covered the tip or dog: " + toastClear.two.bad.join(", "));
      assert(toastClear.samples.every((row) => row.bad.length === 0), tag + " encounter toasts covered the tip or dog while sliding");
      await page.screenshot({ path: path.join(shotDir, tag + "-enc-toasts.png") });
      const thirdToast = await page.evaluate(async () => {
        if (typeof toast === "function") toast("Stay with Bear.", "#1B4F3C");
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        const boxes = (window.__toastBoxes || []).slice();
        const dog = window.__encDogBox || null;
        const tip = { y: 168, h: 24 };
        const bad = [];
        for (const box of boxes) {
          if (box.y < tip.y + tip.h && box.y + box.h > tip.y) bad.push("tip:" + box.s);
          if (dog && box.x < dog.x + dog.w && box.x + box.w > dog.x && box.y < dog.y + dog.h && box.y + box.h > dog.y) bad.push("dog:" + box.s);
        }
        return { boxes, dog, bad };
      });
      assert(thirdToast.boxes.length >= 3, tag + " encounter did not keep a third toast");
      assert.deepStrictEqual(thirdToast.bad, [], tag + " third encounter toast covered the tip or dog: " + thirdToast.bad.join(", "));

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
      const caseText = await page.evaluate(async () => {
        const proto = CanvasRenderingContext2D.prototype;
        const fill = proto.fillText;
        const rows = [];
        proto.fillText = function (s, x, y) {
          const m = this.getTransform();
          const width = this.measureText(String(s)).width;
          rows.push({
            s: String(s),
            fill: String(this.fillStyle),
            left: m.a * (x - (this.textAlign === "center" ? width / 2 : 0)) + m.e,
            right: m.a * (x + (this.textAlign === "center" ? width / 2 : width)) + m.e
          });
          return fill.apply(this, arguments);
        };
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        proto.fillText = fill;
        return rows;
      });
      const sniff = caseText.find((row) => /Sniff trail power/.test(row.s));
      const trail = caseText.find((row) => /clearer trail/.test(row.s));
      assert(sniff && trail, tag + " Case File sniff lines missing");
      assert(!/^#f2f6f0$/i.test(sniff.fill) && !/^#f2f6f0$/i.test(trail.fill), tag + " Case File sniff line used the panel colour");
      const canvasW = await page.evaluate(() => document.querySelector("canvas").width);
      assert(sniff.left >= 8 && sniff.right <= canvasW - 8, tag + " sniff line overflow " + sniff.left + ".." + sniff.right);
      assert(trail.left >= 8 && trail.right <= canvasW - 8, tag + " trail line overflow " + trail.left + ".." + trail.right);
      assert(caseText.some((row) => /Searching for clues|Owner:/.test(row.s)), tag + " Case File details missing");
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

      const rescued = {
        id: "w_pepper_rescued1",
        name: "Pepper",
        breed: "Pepper",
        pat: "spots",
        c1: "#9aa3b8",
        c2: "#6f7790",
        c3: "#fff",
        eye: "#ffd84a",
        wild: "pepper",
        rar: 2
      };
      const photoDog = {
        id: "custom_photo_fallback",
        name: "My Dog",
        breed: "Photo mix",
        pat: "spots",
        c1: "#9aa3b8",
        c2: "#6f7790",
        c3: "#fff",
        eye: "#ffd84a"
      };
      await page.evaluate(async (rescued, photoDog) => {
        save.myCats = [rescued, photoDog];
        persist();
        modal = null;
        window.__storyDogsDrawn = [];
        frame = function () { try { drawCats(0); } catch (e) {} };
        const until = Date.now() + 1500;
        while (Date.now() < until && !(window.__storyDogsDrawn || []).some((row) => row.id === rescued.id)) {
          await new Promise((r) => setTimeout(r, 80));
        }
      }, rescued, photoDog);
      const collection = await page.evaluate((rescued, photoDog) => {
        const tiles = allCats().map((tile) => {
          window.__storyDogsDrawn = [];
          tile.draw(120, 140, 0.55, 0);
          return {
            key: tile.key,
            name: tile.name,
            type: tile.type,
            locked: !!tile.locked,
            drawn: (window.__storyDogsDrawn || []).slice()
          };
        });
        window.__storyDogsDrawn = [];
        drawCats(0);
        return {
          tiles,
          drawn: (window.__storyDogsDrawn || []).slice(),
          ids: (save.myCats || []).map((row) => row.id),
          count: (save.myCats || []).length,
          look: __storyLook(rescued),
          photoLook: __storyLook(photoDog)
        };
      }, rescued, photoDog);
      assert.strictEqual(collection.count, 2, tag + " rescued save count changed");
      assert.deepStrictEqual(collection.ids, [rescued.id, photoDog.id], tag + " rescued save id changed");
      assert(collection.look === "bear" || collection.look === "kenai", tag + " rescued look " + collection.look);
      assert(collection.photoLook === "bear" || collection.photoLook === "kenai", tag + " photo dog look " + collection.photoLook);
      assert(collection.tiles.length >= 8, tag + " collection tile count " + collection.tiles.length);
      assert(collection.tiles.some((tile) => tile.key === "r_ginger"), tag + " missing unrescued Peep rescue tile");
      assert(collection.tiles.some((tile) => tile.key === "rv_Peep"), tag + " missing Peep rival tile");
      assert(collection.tiles.some((tile) => tile.key === rescued.id), tag + " missing rescued tile");
      assert(collection.tiles.some((tile) => tile.key === photoDog.id), tag + " missing photo-made tile");
      for (const tile of collection.tiles) {
        if (tile.key === "lead") {
          assert.strictEqual(tile.name, "Bear", tag + " lead tile is not Bear");
          continue;
        }
        assert(tile.drawn.length > 0, tag + " tile " + tile.key + " drew nothing");
        assert(tile.drawn.every((row) => row.look === "bear" || row.look === "kenai"), tag + " tile " + tile.key + " drew a non Bear/Kenai dog");
      }
      assert(collection.drawn.every((row) => row.look === "bear" || row.look === "kenai"), tag + " collection drew a non Bear/Kenai dog");
      await page.screenshot({ path: path.join(shotDir, tag + "-collection.png") });

      await page.evaluate(() => {
        const art = window.__art80 && __art80.img;
        window.__artBackup = art ? { bearA: art.bearA, kenaiA: art.kenaiA } : null;
        if (art) {
          art.bearA = { complete: false, naturalWidth: 0 };
          art.kenaiA = { complete: false, naturalWidth: 0 };
        }
      });
      const fallback = await page.evaluate((rescued, photoDog) => {
        const tiles = allCats().map((tile) => {
          window.__storyDogsDrawn = [];
          tile.draw(120, 140, 0.55, 0);
          return { key: tile.key, name: tile.name, drawn: (window.__storyDogsDrawn || []).slice() };
        });
        window.__storyDogsDrawn = [];
        drawCats(0);
        return {
          tiles,
          drawn: (window.__storyDogsDrawn || []).slice(),
          ids: (save.myCats || []).map((row) => row.id),
          count: (save.myCats || []).length
        };
      }, rescued, photoDog);
      assert.strictEqual(fallback.count, 2, tag + " fallback changed save count");
      assert.deepStrictEqual(fallback.ids, [rescued.id, photoDog.id], tag + " fallback changed save id");
      for (const tile of fallback.tiles) {
        if (tile.key === "lead") continue;
        assert(tile.drawn.length > 0, tag + " fallback tile " + tile.key + " drew nothing");
        assert(tile.drawn.every((row) => row.look === "bear" || row.look === "kenai"), tag + " fallback tile " + tile.key + " drew a generic dog");
      }
      assert(fallback.drawn.some((row) => row.id === rescued.id && row.fallback), tag + " fallback path did not draw rescued pup");
      assert(fallback.tiles.some((tile) => tile.key === photoDog.id && (tile.drawn || []).some((row) => row.fallback)), tag + " photo-made fallback did not draw");
      assert(fallback.tiles.some((tile) => tile.key === "rv_Peep" && (tile.drawn || []).some((row) => row.look === "bear" || row.look === "kenai")), tag + " Peep fallback was not Bear or Kenai");
      assert(fallback.tiles.some((tile) => tile.key === "r_ginger" && (tile.drawn || []).some((row) => row.look === "bear" || row.look === "kenai")), tag + " unrescued fallback was not Bear or Kenai");
      await page.screenshot({ path: path.join(shotDir, tag + "-collection-fallback.png") });
      await page.evaluate(() => {
        const art = window.__art80 && __art80.img;
        if (art && window.__artBackup) {
          art.bearA = window.__artBackup.bearA;
          art.kenaiA = window.__artBackup.kenaiA;
        }
      });

      await page.reload({ waitUntil: "domcontentloaded" });
      await page.waitForFunction(() => window.World14 && window.__w14 && window.World14T && window.__storyLook, { timeout: 20000 });
      const zoomies = await page.evaluate(async () => {
        const art = window.__art80 && __art80.img;
        if (art && window.__artBackup) {
          art.bearA = window.__artBackup.bearA;
          art.kenaiA = window.__artBackup.kenaiA;
        }
        const sp = World14.SP.find((row) => row.caseZ != null) || World14.SP[0];
        if (window.__w14 && typeof __w14.startEnc === "function") __w14.startEnc(sp);
        if (window.World14T && typeof World14T.secure === "function") World14T.secure();
        window.__storyDogsDrawn = [];
        await new Promise((r) => setTimeout(r, 700));
        return {
          scene,
          mode: typeof G !== "undefined" && G && G.L && G.L.mode,
          drawn: (window.__storyDogsDrawn || []).slice()
        };
      });
      assert(zoomies.drawn.some((row) => row.id === "zoomies"), tag + " Zoomies drew no dog: " + zoomies.scene + " " + zoomies.mode);
      assert(zoomies.drawn.every((row) => row.look === "bear" || row.look === "kenai"), tag + " Zoomies dog was not Bear or Kenai");
      await page.screenshot({ path: path.join(shotDir, tag + "-zoomies.png") });

      const missing = await page.evaluate(async () => {
        const art = window.__art80 && __art80.img;
        window.__artBackup = art ? { bearA: art.bearA, kenaiA: art.kenaiA } : null;
        if (art) {
          art.bearA = { complete: false, naturalWidth: 0 };
          art.kenaiA = { complete: false, naturalWidth: 0 };
        }
        window.__storyDogsDrawn = [];
        if (typeof drawLead === "function") drawLead(80, 120, 1, { t: 0 });
        setScene("wardrobe");
        modal = null;
        await new Promise((r) => setTimeout(r, 200));
        catRig(null, { t: 0 });
        catRig({}, { t: 0 });
        dogRig(null, { t: 0 });
        dogRig({}, { t: 0 });
        return (window.__storyDogsDrawn || []).slice();
      });
      assert(missing.length > 0, tag + " missing-portrait fallback drew nothing");
      assert(missing.every((row) => row.look === "bear" || row.look === "kenai"), tag + " missing-portrait fallback was not Bear or Kenai");
      assert(missing.some((row) => row.fallback), tag + " missing-portrait path did not use the fallback");
      await page.evaluate(() => {
        const art = window.__art80 && __art80.img;
        if (art && window.__artBackup) {
          art.bearA = window.__artBackup.bearA;
          art.kenaiA = window.__artBackup.kenaiA;
        }
      });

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
