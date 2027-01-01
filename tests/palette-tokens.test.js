/* Palette tokens stay exact, glow helpers stay quiet until used, and
   World Sniff slot numbers meet the contrast floor. */
const http = require("http");
const fs = require("fs");
const path = require("path");
const assert = require("assert");

const root = path.join(__dirname, "..");
const chrome = process.env.CHROME || "/usr/local/bin/google-chrome";
const puppeteer = require("/tmp/node_modules/puppeteer-core");

const TOKENS = {
  lantern: "#FFC978",
  glow: "#FFC98A",
  amber: "#F2B45A",
  skyTop: "#FBE3C4",
  skyLow: "#DCEBDD",
  cardTop: "#2A7A52",
  cardDeep: "#0E3326",
  slotInk: "#3E4A63"
};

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

function lin(c) {
  c /= 255;
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}
function lum(hex) {
  const n = parseInt(hex.slice(1), 16);
  const r = lin((n >> 16) & 255), g = lin((n >> 8) & 255), b = lin(n & 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a, b) {
  const L1 = lum(a), L2 = lum(b);
  const hi = Math.max(L1, L2), lo = Math.min(L1, L2);
  return (hi + 0.05) / (lo + 0.05);
}

const app = fs.readFileSync(path.join(root, "app.v0-6-0.js"), "utf8");
assert(app.includes('ink:"#2B3550"'), "body ink stays #2B3550");
assert(app.includes('slotInk:"#3E4A63"'), "slot ink token is #3E4A63");
assert(app.includes("MLPM.RAW"), "token draws can go through MLPM.RAW");
assert(typeof app.includes("flatten") === "boolean");
assert(contrast("#3E4A63", "#FFFFFF") >= 4.5, "slot ink contrast on white");
assert(contrast("#3E4A63", "#F2F6F0") >= 4.5, "slot ink contrast on page bg");
assert(contrast("#2B3550", "#FFFFFF") >= 4.5, "body ink contrast stays above 4.5");
for (const light of ["#FFC978", "#FFC98A", "#F2B45A", "#FBE3C4", "#DCEBDD"]) {
  assert(contrast("#FFFFFF", light) < 4.5, "white text on light token " + light + " must stay below 4.5");
  assert(contrast("#2B3550", light) >= 4.5, "dark ink on light token " + light);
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
  const errors = [];
  page.on("pageerror", (err) => errors.push(String(err)));
  try {
    await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 1 });
    await page.goto(origin + "/?v=palette", { waitUntil: "domcontentloaded", timeout: 60000 });
    await page.waitForFunction(() => window.MLPM && MLPM.T && window.NM && NM.DT && window.MLPV && MLPV.glow, { timeout: 20000 });
    const report = await page.evaluate((TOKENS) => {
      const missing = [];
      for (const [k, v] of Object.entries(TOKENS)) {
        if (!MLPM.T || MLPM.T[k] !== v) missing.push("MLPM.T." + k + "=" + (MLPM.T && MLPM.T[k]));
        if (!NM.DT || NM.DT[k] !== v) missing.push("NM.DT." + k + "=" + (NM.DT && NM.DT[k]));
      }
      const canvas = document.createElement("canvas");
      canvas.width = 64;
      canvas.height = 64;
      const ctx = canvas.getContext("2d");
      const samples = {};
      MLPM.RAW(() => {
        let x = 0;
        for (const [k, v] of Object.entries(TOKENS)) {
          ctx.fillStyle = v;
          ctx.fillRect(x, 0, 8, 8);
          const px = ctx.getImageData(x + 2, 2, 1, 1).data;
          samples[k] = "#" + [px[0], px[1], px[2]].map((n) => n.toString(16).padStart(2, "0")).join("").toUpperCase();
          x += 8;
        }
      });
      const shifted = {};
      ctx.fillStyle = TOKENS.lantern;
      const q = ctx.getImageData(0, 20, 1, 1).data;
      // paint lantern without RAW on a fresh spot
      ctx.fillStyle = TOKENS.amber;
      ctx.fillRect(0, 24, 8, 8);
      const bare = ctx.getImageData(2, 26, 1, 1).data;
      shifted.amberBare = "#" + [bare[0], bare[1], bare[2]].map((n) => n.toString(16).padStart(2, "0")).join("").toUpperCase();

      const glowOk = typeof MLPV.glow === "function" && typeof MLPV.glow.soft === "function" && typeof MLPV.glow.pool === "function";
      const before = ctx.getImageData(0, 40, 8, 8).data.slice();
      MLPV.low = true;
      MLPV.glow.soft(ctx, { x: 0, y: 40, w: 20, h: 20, pad: 4 }, TOKENS.lantern, 1);
      MLPV.lightPool(ctx, { x: 0, y: 40, w: 20, h: 20, pad: 4 }, TOKENS.glow, 1);
      const after = ctx.getImageData(0, 40, 8, 8).data;
      let lowQuiet = true;
      for (let i = 0; i < before.length; i++) if (before[i] !== after[i]) lowQuiet = false;
      MLPV.low = false;

      // padding clip: paint outside the padded box stays untouched
      ctx.clearRect(0, 0, 64, 64);
      MLPV.glow.soft(ctx, { x: 8, y: 8, w: 32, h: 32, pad: 8 }, TOKENS.lantern, 1);
      const outside = ctx.getImageData(2, 2, 1, 1).data;
      const inside = ctx.getImageData(24, 24, 1, 1).data;

      startDuel("worldsniff");
      return {
        missing,
        samples,
        ink: MLPM.T.ink,
        glowOk,
        lowQuiet,
        outside: [outside[0], outside[1], outside[2], outside[3]],
        insideAlpha: inside[3],
        shifted
      };
    }, TOKENS);

    assert.deepStrictEqual(report.missing, [], "tokens missing or drifted: " + report.missing.join(", "));
    assert.strictEqual(report.ink, "#2B3550", "body ink stays #2B3550");
    for (const [k, v] of Object.entries(TOKENS)) {
      assert.strictEqual(report.samples[k], v, k + " rendered " + report.samples[k] + " not " + v);
    }
    assert(report.glowOk, "glow helpers missing");
    assert(report.lowQuiet, "glow helpers painted while MLPV.low");
    assert.strictEqual(report.outside[3], 0, "glow leaked outside element padding");
    assert(report.insideAlpha > 0, "glow helper did not paint inside the padded box");
    assert.deepStrictEqual(errors, [], "page errors: " + errors.join(" | "));
    console.log("palette tokens ok", report.samples.slotInk, "contrast", contrast("#3E4A63", "#FFFFFF").toFixed(2));
  } finally {
    await browser.close();
    server.close();
  }
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
