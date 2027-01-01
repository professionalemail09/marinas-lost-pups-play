/* Online rooms and PeerJS stay gone. Same-device duels and nearby play remain. */
const http = require("http");
const fs = require("fs");
const path = require("path");
const assert = require("assert");

const root = path.join(__dirname, "..");
const chrome = process.env.CHROME || "/usr/local/bin/google-chrome";
const puppeteer = require("/tmp/node_modules/puppeteer-core");
const app = fs.readFileSync(path.join(root, "app.v0-6-0.js"), "utf8");
const sw = fs.readFileSync(path.join(root, "sw15.js"), "utf8");

assert(!fs.existsSync(path.join(root, "peerjs.min.js")), "peerjs.min.js is removed from the repo");
assert(!fs.existsSync(path.join(root, "licenses/LICENSE-PeerJS.txt")), "the PeerJS license file is removed");
assert(!app.includes("peerjs.min.js"), "the live bundle does not request peerjs.min.js");
assert(!app.includes("PeerTransport"), "PeerTransport is gone");
assert(!app.includes("new Peer"), "the bundle never constructs Peer");
assert(!app.includes("drawOnline"), "the online room screen is gone");
assert(!app.includes("Host a Room"), "host-a-room copy is gone");
assert(!app.includes('scene:"online"'), "no mode scene is online");
assert(!app.includes('scene:"friends16"'), "no mode scene is friends16");
assert(!/peerjs\.min\.js/.test(sw.slice(sw.indexOf("F=["))), "the service worker precache does not list peerjs");
assert(sw.includes("mlp-v0-6-35"), "service worker cache bumped");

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

const BANNED = /play with friends|invite & challenge|host a room|join with code|room code|online duels|your invite code|play online/i;

(async () => {
  const server = await serve();
  const origin = "http://127.0.0.1:" + server.address().port;
  const peer = [];
  const browser = await puppeteer.launch({
    executablePath: chrome,
    headless: "new",
    args: ["--no-sandbox", "--disable-dev-shm-usage"]
  });
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 1 });
    page.on("request", (req) => {
      if (/peerjs/i.test(req.url())) peer.push(req.url());
    });
    await page.goto(origin + "/?ref=FRIEND1&duel=abc", { waitUntil: "domcontentloaded", timeout: 60000 });
    await page.waitForFunction(() => typeof setScene === "function" && typeof MODES !== "undefined" && typeof startMode === "function", { timeout: 20000 });
    await page.evaluate(() => {
      const proto = CanvasRenderingContext2D.prototype;
      const fill = proto.fillText;
      window.__drawn = [];
      proto.fillText = function (text) {
        if (typeof text === "string") window.__drawn.push(text);
        return fill.apply(this, arguments);
      };
    });
    const report = await page.evaluate(async () => {
      const seen = [];
      const bad = [];
      function note(label) {
        seen.push(label + ":" + scene);
        if (scene === "online" || scene === "friends16") bad.push(label);
      }
      const menuScenes = ["modes", "duels", "map", "home", "settings22", "wardrobe", "shop", "cafe", "rescue", "title", "world", "posse"];
      for (const id of menuScenes) {
        setScene(id);
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        note("scene " + id);
      }
      setScene("modes");
      scrollOff = 0;
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      scrollOff = 5000;
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      note("modes scrolled");
      const visible = MODES.filter((m) => !m.hide).map((m) => m.id);
      for (const id of visible) {
        try { startMode(id); } catch (e) {}
        await new Promise((r) => requestAnimationFrame(r));
        note("mode " + id);
        setScene("modes");
      }
      try { startMode("online"); } catch (e) {}
      note("forced online");
      try { startMode("friends16"); } catch (e) {}
      note("forced friends");
      setScene("online");
      note("set online");
      setScene("friends16");
      note("set friends");
      const nearby = MODES.find((m) => m.id === "nearby" || m.scene === "nearby");
      return {
        bad,
        seen,
        visible,
        hasOnline: MODES.some((m) => m.id === "online" || m.scene === "online"),
        hasFriends: MODES.some((m) => m.id === "friends16" || m.scene === "friends16"),
        nearby: nearby ? nearby.id : null,
        drawn: window.__drawn.filter((t) => /friend|online|invite|room code|peer/i.test(t))
      };
    });
    assert.deepStrictEqual(report.bad, [], "a menu path reached online or friends: " + report.bad.join(", "));
    assert.strictEqual(report.hasOnline, false, "online mode is still registered");
    assert.strictEqual(report.hasFriends, false, "friends16 mode is still registered");
    assert.ok(report.nearby, "nearby play is still registered");
    assert.deepStrictEqual(peer, [], "peerjs.min.js was requested: " + peer.join(", "));
    const hit = report.drawn.filter((t) => BANNED.test(t));
    assert.deepStrictEqual(hit, [], "banned online copy was drawn: " + hit.join(" | "));
    console.log("no online paths", report.visible.length, "menu modes, nearby", report.nearby);
  } finally {
    await browser.close();
    server.close();
  }
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
