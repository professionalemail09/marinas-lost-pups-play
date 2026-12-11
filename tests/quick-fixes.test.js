/* Quick fixes: empty Nearby bar, Button game-over arming, forgiving
   country guesses, Word Hunt adult block, and Bear/Kenai instead of a
   generic dog emoji. */
const fs = require("fs");
const path = require("path");
const assert = require("assert");

const root = path.join(__dirname, "..");
const app = fs.readFileSync(path.join(root, "app.v0-6-0.js"), "utf8");
const nearby = fs.readFileSync(path.join(root, "nearby.js"), "utf8");
const art = fs.readFileSync(path.join(root, "art80.js"), "utf8");

assert(nearby.includes("#nearBar[hidden],#nearBar:empty{display:none !important;pointer-events:none !important;visibility:hidden}"), "an empty Nearby bar stays hidden and cannot take taps");
assert(nearby.includes('bar.style.display = "none"'), "hideBar forces the bar off");
assert(nearby.includes("top:72px"), "a live Nearby bar sits below the title");

assert(app.includes("r.goAt=Date.now(),r.goArm=0"), "tap 70 arms game over without accepting the same release");
assert(app.includes("r.goArm&&Date.now()-(r.goAt||0)>=400"), "game over ignores input until a later press, about 400ms");
assert(app.includes('f("Game Over"') || app.includes('f("Game Over",'), "game over still says Game Over");

assert(app.includes("window.wsMatch=wsMatch"), "World Sniff publishes the fuzzy matcher");
assert(app.includes("window.wsMatch"), "Globe Hunt calls the shared matcher");
assert(app.includes('const typed=he.input;he.input=""'), "Globe Hunt clears the box on every submit");
assert(app.includes('"brasil":"Brazil"'), "Brasil is an alias for Brazil");

const blockAt = app.indexOf('const block=new Set("');
assert(blockAt > 0, "Word Hunt has an adult blocklist");
const blockQuote = blockAt + 'const block=new Set("'.length;
const blockEnd = app.indexOf('".split(",")', blockQuote);
assert(blockEnd > blockQuote, "blocklist string");
const block = new Set(app.slice(blockQuote, blockEnd).split(","));
for (const word of ["pubic", "milfs", "penis", "pussy", "dildo", "whore", "fucks"]) {
  assert(block.has(word), word + " is blocked");
}
assert(app.includes(".filter(w=>!block.has(w))"), "blocked words are removed from the lists");
assert(app.includes("block.has(O.cur)||!t.has(O.cur)"), "a blocked guess is rejected");

const ansStart = app.indexOf('const block=new Set(');
const ansQuote = app.indexOf('e="', ansStart);
const ansEnd = app.indexOf('".match(/.{5}/g)', ansQuote);
const answers = app.slice(ansQuote + 3, ansEnd).match(/.{5}/g).filter((w) => !block.has(w));
const guessQuote = app.indexOf('t=new Set("', ansEnd);
const guessEnd = app.indexOf('".match(/.{5}/g)', guessQuote);
const guesses = app.slice(guessQuote + 11, guessEnd).match(/.{5}/g).concat(answers).filter((w) => !block.has(w));
for (const word of block) {
  assert(!answers.includes(word), word + " cannot be a target");
  assert(!guesses.includes(word), word + " cannot be a guess");
}

assert(!app.includes("\\u{1F436} Marina's Word Hunt"), "Word Hunt title does not use a generic dog emoji");
assert(app.includes('__art80.face(z,titleX-titleW/2-16,30,26,"bearA")'), "Word Hunt title uses Bear");
assert(!app.includes("\\u{1F436} vs"), "Chicken Race and Bones Ball do not use a generic dog emoji");
assert(app.includes('"Bear vs CPU"') && app.includes('"Bear vs Kenai"'), "the pickers name Bear and Kenai");
assert(art.includes("face: face"), "portrait helper is on the 80s art");

console.log("quick fixes checks passed");
