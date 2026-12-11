/* One shared great-circle helper for every country clue.
   Distance is haversine kilometres. The arrow bearing is the initial
   course from the guess to the secret, snapped to the same 8 compass
   points as the label. North is 0° and the snap never lands off the list. */
const fs = require("fs");
const path = require("path");
const assert = require("assert");
const src = fs.readFileSync(path.join(__dirname, "..", "app.v0-6-0.js"), "utf8");

const xm = src.match(/function X\(Q,oe\)\{[^}]+\}/);
const sm = src.match(/function se\(Q,oe\)\{[^}]+\}/);
const omStart = src.indexOf('const le=["N","NE","E","SE","S","SW","W","NW"]');
const omEnd = src.indexOf("function z(Q,oe)", omStart);
assert(xm && sm && omStart > 0 && omEnd > omStart, "shared km, bearing, and compass helpers");
const ae = Math.PI / 180;
eval(xm[0]);
eval(sm[0]);
eval(src.slice(omStart, omEnd));

assert(!src.includes("6371*Math.acos"), "Shape Sniffer no longer keeps a second distance formula");
assert(src.includes("function _(m,U){return window.GlobeHuntMode.km(m,U)}"), "Shape Sniffer uses the shared helper");
assert(src.includes('{n:"Fiji",c:[178.99,-16.99]'), "Fiji sits in the Pacific, not the Atlantic");
assert(src.includes("de.km===0?") && src.includes('N.km===0'), "a correct guess shows arrival, not an arrow");

const cases = [
  { name: "France -> Japan", from: [2.46, 46.62], to: [137.98, 36.64], km: 9749, dir: "NE" },
  { name: "USA -> Brazil", from: [-99.25, 39.58], to: [-53.1, -10.84], km: 7354, dir: "SE" },
  { name: "Canada -> Mexico", from: [-102.5, 58], to: [-102.52, 23.98], km: 3783, dir: "S" },
  { name: "Australia -> New Zealand", from: [134.37, -25.65], to: [170.56, -43.95], km: 3835, dir: "SE" },
  { name: "Chile -> Argentina", from: [-71.28, -35.56], to: [-65.16, -35.17], km: 557, dir: "E" },
  { name: "Fiji -> Samoa", from: [178.99, -16.99], to: [-172.437, -13.631], km: 992, dir: "E" },
  { name: "Iceland -> Norway", from: [-18.53, 65], to: [14, 64.28], km: 1534, dir: "E" },
  { name: "Russia -> USA", from: [78.39, 62.13], to: [-99.25, 39.58], km: 8703, dir: "N" }
];

let failed = 0;
for (const c of cases) {
  const km = X(c.from, c.to);
  const br = se(c.from, c.to);
  const dir = O(br);
  const tol = Math.max(c.km * 0.02, 40);
  const ok = Math.abs(km - c.km) <= tol && dir.d === c.dir && dir.deg === ["N", "NE", "E", "SE", "S", "SW", "W", "NW"].indexOf(c.dir) * 45;
  console.log(
    (ok ? "PASS" : "FAIL") + "  " + c.name +
    "  " + km.toFixed(1) + " km  bearing " + br.toFixed(1) + "° " + dir.d + " arrow " + dir.deg + "°"
  );
  if (!ok) failed++;
}

const same = X([2.46, 46.62], [2.46, 46.62]);
assert(same < 0.001, "a country against itself is 0 km, got " + same);
const north = O(0), edge = O(337.5), half = O(22.5);
assert.strictEqual(north.d, "N");
assert.strictEqual(north.deg, 0);
assert.strictEqual(edge.d, "N", "337.5° snaps to north, not off the list");
assert.strictEqual(edge.deg, 0);
assert.strictEqual(half.d, "NE");
assert.strictEqual(half.deg, 45);
assert.strictEqual(O(90).d, "E");
assert.strictEqual(O(180).deg, 180);

const dateLine = X([179, -17], [-179, -17]);
assert(dateLine < 300, "two degrees across the date line is a short hop, got " + dateLine.toFixed(0));
assert.strictEqual(O(se([179, -17], [-179, -17])).d, "E");

if (failed) process.exit(1);
console.log("geo bearing ok");
