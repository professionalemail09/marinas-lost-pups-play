/* Country silhouettes get a crisp edge stroke, drawn for a 2x to 3x screen. */
const fs = require("fs");
const path = require("path");
const assert = require("assert");
const app = fs.readFileSync(path.join(__dirname, "..", "app.v0-6-0.js"), "utf8");

assert(app.includes("window.MLP_EDGE="), "shared country-edge painter");
assert(app.includes("window.__dprCap||3"), "canvas stays sharp through a 3x screen");
assert(app.includes('MLP_EDGE.ink(lay,"#F4F7F2")'), "World Sniff outlines the land on the navy card");
assert(app.includes('MLP_EDGE.paint(m,he,0,0,iw,ih'), "Shape Sniffer outlines the terrain image");
assert(app.includes('MLP_EDGE.paint(K,__im,'), "City Sniff outlines the country card");
assert(app.includes('r.strokeStyle="#0E3326"'), "vector coastlines use a dark forest edge");
console.log("country edges outlined");
