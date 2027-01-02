/* Modes shows 17 equal cards. Funny Duels keeps only the duel-only games.
   Hidden modes stay in the code and are not launched by a visible control. */
const http = require("http");
const fs = require("fs");
const path = require("path");
const assert = require("assert");

const root = path.join(__dirname, "..");
const chrome = process.env.CHROME || "/usr/local/bin/google-chrome";
const puppeteer = require("/tmp/node_modules/puppeteer-core");

const PICKER = [
  "Story", "World Sniff", "Shape Sniffer", "Flag Fetch", "Wardrobe", "The Button",
  "Pack Groups", "Word Hunt", "Frazzle", "Numberless", "City Sniff", "Globe Hunt",
  "Chess", "Fetch! Quiz", "Agility Course", "Bones Ball", "Funny Duels"
];
const DUELS = ["Nap-Off", "Sprint Race", "Knock It Off the Table", "Staring Contest", "Crate Fit", "Zoomies Duel"];
const HIDDEN = [
  "Park Hunt", "Sniff Trail", "Squeaky Frenzy", "Boss Battles", "Pup Cafe", "Co-op Cleanup", "Co-op Zoomies",
  "Rescue Missions", "Endless Box", "Daily Puzzle Box", "Haunted Howl", "Time Attack", "Pup Posse",
  "Photo Mode", "Daily Rewards", "Daily Login Rewards", "Nearby", "Nearby (same Wi-Fi)", "Chicken Race",
  "Treat Thief", "Mud Puddle Roulette", "Squeaky Spin", "Today's Puzzles"
];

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

function overlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

(async () => {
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
      await page.setViewport({ width: w, height: h, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
      await page.goto(origin + "/?v=picker", { waitUntil: "domcontentloaded", timeout: 60000 });
      await page.waitForFunction(() => typeof setScene === "function" && window.__modePicker, { timeout: 20000 });

      const picker = await page.evaluate(async () => {
        const lines = [];
        const fill = CanvasRenderingContext2D.prototype.fillText;
        CanvasRenderingContext2D.prototype.fillText = function (s) { lines.push(String(s)); return fill.apply(this, arguments); };
        modal = null; scrollOff = 0; setScene("modes");
        const until = Date.now() + 500;
        while (Date.now() < until) await new Promise((r) => requestAnimationFrame(r));
        const cards = [];
        const seen = new Set();
        for (const y of [0, 280, 560, 900, 1400]) {
          scrollOff = y;
          await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
          for (const b of btns || []) {
            if (b.h !== 86) continue;
            const key = Math.round(b.x) + ":" + Math.round(b.y + scrollOff);
            if (seen.has(key)) continue;
            seen.add(key);
            cards.push({ x: b.x, y: b.y, w: b.w, h: b.h });
          }
        }
        CanvasRenderingContext2D.prototype.fillText = fill;
        return {
          cards: window.__modePicker.cards,
          sections: window.__modePicker.sections,
          lines: [...new Set(lines)],
          sizes: cards.map((card) => Math.round(card.w) + "x" + Math.round(card.h))
        };
      });
      assert.deepStrictEqual(picker.cards, PICKER, tag + " picker cards " + picker.cards.join(", "));
      assert.deepStrictEqual(picker.sections, ["Play", "Puzzles", "Games"], tag + " sections");
      for (const name of HIDDEN) {
        assert(!picker.lines.includes(name), tag + " modes still shows " + name);
      }
      assert(picker.sizes.length >= 8, tag + " picker cards missing");
      assert(picker.sizes.every((size) => size === picker.sizes[0]), tag + " picker cards differ: " + picker.sizes.join(", "));

      const duels = await page.evaluate(async () => {
        const lines = [];
        const fill = CanvasRenderingContext2D.prototype.fillText;
        CanvasRenderingContext2D.prototype.fillText = function (s) { lines.push(String(s)); return fill.apply(this, arguments); };
        modal = null; scrollOff = 0; setScene("duels");
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        const cards = (btns || []).filter((b) => b.h === 86);
        CanvasRenderingContext2D.prototype.fillText = fill;
        return { names: window.__modePicker.duels, lines: [...new Set(lines)], sizes: cards.map((b) => Math.round(b.w) + "x" + Math.round(b.h)) };
      });
      assert.deepStrictEqual(duels.names, DUELS, tag + " duel cards " + duels.names.join(", "));
      for (const name of HIDDEN.concat(["World Sniff", "Flag Fetch", "Chess", "The Button", "Shape Sniffer"])) {
        if (DUELS.includes(name)) continue;
        assert(!duels.lines.includes(name), tag + " Funny Duels still shows " + name);
      }
      assert(duels.sizes.length === 6, tag + " duel card count " + duels.sizes.length);
      assert(duels.sizes.every((size) => size === duels.sizes[0]), tag + " duel cards differ");

      const launches = await page.evaluate(async () => {
        const hiddenScene = [];
        const hiddenMode = ["parkhunt", "sniff", "squeaky", "chick", "mlp_parkhunt", "mlp_sniff", "mlp_squeaky", "mlp_chick", "boss16", "cafe", "coop", "rescue", "endless", "daily", "seasonal", "time", "posse", "photo", "streak", "nearby"];
        function note(where) {
          const duel = typeof D !== "undefined" && D && D.id;
          const mode = typeof G !== "undefined" && G && G.L && G.L.mode;
          if (hiddenMode.includes(duel) || hiddenMode.includes(mode) || ["cafe", "cafe2", "rescue", "posse", "photo", "bosssel", "club", "nearby"].includes(scene)) {
            hiddenScene.push(where + " -> " + scene + " " + (duel || mode || ""));
          }
        }
        setScene("home"); modal = null;
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        const home = (btns || []).slice();
        for (let i = 0; i < home.length; i++) {
          setScene("home"); modal = null;
          await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
          const b = (btns || [])[i];
          if (b && b.fn) b.fn();
          note("home " + i);
        }
        setScene("modes"); scrollOff = 0;
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        for (const y of [0, 400, 900]) {
          scrollOff = y;
          await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
          const cards = (btns || []).filter((b) => b.h === 86);
          for (const card of cards) {
            modal = null;
            card.fn();
            note("picker");
            if (modal) modal = null;
          }
        }
        setScene("duels"); scrollOff = 0;
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        for (const card of (btns || []).filter((b) => b.h === 86)) {
          card.fn();
          note("duel");
          setScene("duels");
        }
        return hiddenScene;
      });
      assert.deepStrictEqual(launches, [], tag + " visible control launched a hidden mode: " + launches.join(" | "));

      const stats = await page.evaluate(async () => {
        modal = null;
        setScene("cats");
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        statSel = allCats()[0];
        modal = "stats";
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        await new Promise((r) => setTimeout(r, 80));
        return (btns || []).map((b) => ({ x: b.x, y: b.y, w: b.w, h: b.h }));
      });
      const close = stats.find((b) => b.w <= 52 && b.h <= 52 && b.x > 280);
      const funny = stats.find((b) => b.w >= 110 && b.w <= 140 && b.h <= 52 && b.x > 120);
      assert(close && funny, tag + " stat card controls missing");
      assert(!overlap(close, funny), tag + " close X overlaps Funny Stats");
      await page.close();
      console.log(tag, "mode picker ok");
    }
    console.log("mode picker ok");
  } finally {
    await browser.close();
    server.close();
  }
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
