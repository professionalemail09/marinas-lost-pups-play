/* The Marcia display map used to rewrite that name into "Bear & Kenai".
   After Marcia's own labels became Bear, those rules doubled the name
   ("Bear" -> "Bear & Kenai" -> "Bear & Kenai & Kenai"). Buttons map the
   label once, and fillText maps it again, so this applies the live map twice. */
const fs = require("fs");
const path = require("path");
const assert = require("assert");

const root = path.join(__dirname, "..");
const app = fs.readFileSync(path.join(root, "app.v0-6-0.js"), "utf8");
const start = app.indexOf('const w=[["Marina","Marina"]');
const end = app.indexOf(",$=new Map(w)", start);
assert(start > 0 && end > start, "name map is in the bundle");
const built = new Function(app.slice(start, end) + ",$=new Map(w); return {w,B,K,$};")();

function apply(text) {
  const re = new RegExp(built.w.map(([key]) => built.B.has(key)
    ? "\\b" + built.K(key) + (key.endsWith("r") || key.startsWith("Purr") || key === "purr" ? "" : "(?=s?\\b|'|\u2019)")
    : built.K(key)).join("|"), "gu");
  return text.replace(re, (hit) => built.$.has(hit) ? built.$.get(hit) : hit);
}

function shown(text) {
  return apply(apply(text));
}

const banned = ["Kenai & Kenai", "Bear & Bear"];
for (const label of ["Bear", "Bear's", "Kenai", "Marina", "Meet Bear!", "Bear and Kenai"]) {
  const out = shown(label);
  for (const phrase of banned) assert(!out.includes(phrase), label + " displays as " + out);
}
assert.strictEqual(shown("Bear"), "Bear");
assert.strictEqual(shown("Kenai"), "Kenai");
assert.strictEqual(shown("Marina"), "Marina");

const literal = /"((?:\\.|[^"\\])*)"/g;
let match;
while ((match = literal.exec(app))) {
  let text;
  try { text = JSON.parse('"' + match[1] + '"'); } catch (e) { continue; }
  const out = shown(text);
  for (const phrase of banned) {
    assert(!out.includes(phrase), "mapped copy contains " + phrase + ": " + out.slice(0, 160));
    assert(!text.includes(phrase), "bundle contains " + phrase);
  }
}

console.log("no doubled Bear or Kenai names");
