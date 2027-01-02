/* New deploys activate on reload: skipWaiting, clients.claim, old caches
   gone, and controllerchange reloads once without looping. */
const http = require("http");
const fs = require("fs");
const path = require("path");
const assert = require("assert");

const root = path.join(__dirname, "..");
const chrome = process.env.CHROME || "/usr/local/bin/google-chrome";
const puppeteer = require("/tmp/node_modules/puppeteer-core");

const sw15 = fs.readFileSync(path.join(root, "sw15.js"), "utf8");
const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
const app = fs.readFileSync(path.join(root, "app.v0-6-0.js"), "utf8");

assert(sw15.includes("skipWaiting"), "sw15 skipWaiting");
assert(sw15.includes("clients.claim"), "sw15 clients.claim");
assert(sw15.includes("SKIP_WAITING"), "sw15 accepts SKIP_WAITING");
assert(sw15.includes("caches.delete"), "sw15 deletes old caches");
assert(sw.includes("skipWaiting"), "kill-switch skipWaiting");
assert(sw.includes("clients.claim"), "kill-switch clients.claim");
assert(!sw.includes("c.navigate"), "kill-switch does not navigate clients");
assert(app.includes("controllerchange"), "client listens for controllerchange");
assert(app.includes("SKIP_WAITING"), "client asks a waiting worker to skip");
assert(!app.includes("mllsw15"), "session lock that blocked later updates is gone");
assert(app.includes('updateViaCache:"none"'), "SW updates bypass the HTTP cache");

function serve(getOverride) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const url = req.url.split("?")[0];
      const rel = url === "/" ? "index.html" : decodeURIComponent(url.replace(/^\/+/, ""));
      const file = path.join(root, rel);
      if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
        res.writeHead(404); res.end(); return;
      }
      const ext = path.extname(file);
      const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".json": "application/json", ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".woff2": "font/woff2" };
      res.setHeader("Content-Type", types[ext] || "application/octet-stream");
      res.setHeader("Cache-Control", "no-store");
      if (rel === "sw15.js" && getOverride()) {
        res.end(getOverride());
        return;
      }
      res.end(fs.readFileSync(file));
    });
    server.listen(0, "127.0.0.1", () => resolve(server));
  });
}

(async () => {
  let override = null;
  const server = await serve(() => override);
  const origin = "http://127.0.0.1:" + server.address().port;
  const browser = await puppeteer.launch({
    executablePath: chrome,
    headless: "new",
    args: ["--no-sandbox", "--disable-dev-shm-usage"]
  });
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (err) => errors.push(String(err)));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  try {
    await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
    await page.goto(origin + "/?v=sw", { waitUntil: "domcontentloaded", timeout: 60000 });
    await page.evaluate(async () => {
      const rs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(rs.map((r) => r.unregister()));
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    });
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => typeof setScene === "function", { timeout: 20000 });
    const swReady = Date.now();
    while (Date.now() - swReady < 20000) {
      const ready = await page.evaluate(async () => {
        const reg = await navigator.serviceWorker.getRegistration();
        return !!(reg && reg.active && navigator.serviceWorker.controller);
      });
      if (ready) break;
      await new Promise((r) => setTimeout(r, 150));
    }
    const controlled = await page.evaluate(() => !!(navigator.serviceWorker.controller && navigator.serviceWorker.controller.scriptURL.includes("sw15.js")));
    assert(controlled, "sw15 controls the page after reload");

    const first = await page.evaluate(async () => {
      const keys = await caches.keys();
      return {
        controller: navigator.serviceWorker.controller && navigator.serviceWorker.controller.scriptURL,
        keys
      };
    });
    assert(first.controller && first.controller.includes("sw15.js"), "sw15 controls the page");
    assert(first.keys.includes("mlp-v0-6-40"), "current cache is open: " + first.keys.join(","));

    let loads = 0;
    page.on("load", () => { loads += 1; });

    override = sw15.replace("mlp-v0-6-40", "mlp-v0-6-40b") + "\n// update-probe\n";
    await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.getRegistration();
      await reg.update();
    });

    const updateWait = Date.now();
    let sawNewCache = false;
    while (Date.now() - updateWait < 25000) {
      try {
        sawNewCache = await page.evaluate(async () => (await caches.keys()).includes("mlp-v0-6-40b"));
      } catch (e) {
        sawNewCache = false;
      }
      if (sawNewCache) break;
      await new Promise((r) => setTimeout(r, 200));
    }
    assert(sawNewCache, "updated worker opened the new cache");

    await new Promise((r) => setTimeout(r, 1500));
    const after = await page.evaluate(async () => {
      const keys = await caches.keys();
      const regs = await navigator.serviceWorker.getRegistrations();
      return {
        keys,
        scene: typeof scene === "undefined" ? null : scene,
        controller: navigator.serviceWorker.controller && navigator.serviceWorker.controller.scriptURL,
        regs: regs.length
      };
    });
    assert(after.controller && after.controller.includes("sw15.js"), "still controlled after update");
    assert(after.keys.includes("mlp-v0-6-40b"), "new cache activated: " + after.keys.join(","));
    assert(!after.keys.includes("mlp-v0-6-40"), "old version cache removed: " + after.keys.join(","));
    assert(loads <= 2, "reload loop: saw " + loads + " load events after the update");
    assert(after.scene === "modes" || after.scene, "game still running after update");

    // extra reloads must stay stable
    const beforeStable = loads;
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => typeof setScene === "function", { timeout: 20000 });
    await new Promise((r) => setTimeout(r, 1200));
    assert(loads <= beforeStable + 1, "manual reload started another loop: " + loads);

    const realErrors = errors.filter((e) => !/net::ERR_|Failed to load resource/.test(e));
    assert.deepStrictEqual(realErrors, [], "console/page errors: " + realErrors.join(" | "));
    console.log("sw update ok", { loads, keys: after.keys });
  } finally {
    await browser.close();
    server.close();
  }
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
