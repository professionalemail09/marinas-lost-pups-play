/* Shipped files must not carry Litter Legends leftovers.
   "glitter" is allowed: the letters litter sit inside the sparkle effect name
   glitterBurst, which is not a litter box. */
const fs = require("fs");
const path = require("path");
const assert = require("assert");

const root = path.join(__dirname, "..");
const skip = new Set([".git", "node_modules", "tests"]);
const exts = new Set([".js", ".html", ".json", ".css", ".svg", ".txt", ".md"]);
const terms = ["marcia", "roomba", "mll_", "litter", "scoopurr", "litterlegends", "admob"];

function walk(dir, out) {
  for (const name of fs.readdirSync(dir)) {
    if (skip.has(name) || name === "package.json") continue;
    const file = path.join(dir, name);
    const stat = fs.statSync(file);
    if (stat.isDirectory()) walk(file, out);
    else if (exts.has(path.extname(name).toLowerCase())) out.push(file);
  }
}

const files = [];
walk(root, files);
const hits = [];
for (const file of files) {
  const text = fs.readFileSync(file, "utf8");
  const rel = path.relative(root, file);
  for (const term of terms) {
    const re = new RegExp(term, "ig");
    let match;
    while ((match = re.exec(text))) {
      const around = text.slice(Math.max(0, match.index - 8), match.index + term.length + 8);
      if (term === "litter" && /glitter/i.test(around)) continue;
      hits.push(rel + ": " + around.replace(/\s+/g, " "));
    }
  }
}
assert.deepStrictEqual(hits, [], "Litter Legends leftovers:\n" + hits.slice(0, 20).join("\n"));
console.log("no litter legends leftovers in", files.length, "shipped files");
