/* Displayed dog names stay Bear or Kenai. Zoomies sock text matches the goal,
   and score popups stay off each other and off the dog. */
const http = require("http");
const fs = require("fs");
const path = require("path");
const assert = require("assert");

const root = path.join(__dirname, "..");
const chrome = process.env.CHROME || "/usr/local/bin/google-chrome";
const puppeteer = require("/tmp/node_modules/puppeteer-core");

const DOG_NAMES = [
  "Biscuit", "Pepper", "Waffles", "Juniper", "Rocket", "Maple", "Noodle", "Ziggy", "Pickles",
  "Clover", "Hazel", "Tank", "Poppy", "Bandit", "Olive", "Bruno", "Nugget", "Luna", "Scrappy",
  "Cinnamon", "Rufus", "Daisy", "Moose", "Pretzel", "Willow", "Bolt", "Tofu", "Kona", "Peanut",
  "Archie", "Mocha", "Rosie", "Sarge", "Dumpling", "Ollie", "Tilly", "Gizmo", "Basil", "Remy",
  "Fudge", "Sprocket", "Mabel", "Chewie", "Rolo", "Pip", "Banjo", "Sunny", "Duke", "Bean",
  "Peep", "Mochi", "Oreo", "Pumpkin", "Muffin"
];

const ALLOW = [/Biscuit Making/g, /Moon Biscuit/g, /Sunny Bedding/g, /Sunny Park/g, /Fish Tank/g, /Rocket Boots/g];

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
  let shown = String(text || "");
  for (const rule of ALLOW) shown = shown.replace(rule, " ");
  for (const name of DOG_NAMES) {
    if (new RegExp("\\b" + name + "\\b").test(shown)) return name;
  }
  return null;
}

function overlaps(a, b) {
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
        persist();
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
        return { lines: [...new Set(lines)], zoom, kenaiZoom, species: World14.SP.map((row) => row.n), cases: World14.CASES.map((row) => row.n) };
      });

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
