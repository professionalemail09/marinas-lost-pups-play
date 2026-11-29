/* The Button keeps the original tap lines and skips the options screen. */
const fs = require("fs");
const path = require("path");
const assert = require("assert");

const root = path.join(__dirname, "..");
const app = fs.readFileSync(path.join(root, "app.v0-6-0.js"), "utf8");
const sw = fs.readFileSync(path.join(root, "sw15.js"), "utf8");

const start = app.indexOf('const e=[[0,0,"Hit the button"]');
const end = app.indexOf("function i(r){", start);
assert(start > 0 && end > start, "line table is in the live bundle");
const msgFor = new Function(app.slice(start, end) + "\nreturn t;")();

function expect(n) {
  if (n === 0) return "Hit the button";
  if (n >= 1 && n <= 4) return "Hit it again";
  if (n === 5) return "One more time";
  if (n === 6) return "Too many times";
  if (n === 7) return "You lose";
  if (n === 8) return "Okay, you're gonna keep going";
  if (n === 9) return "Nothing's gonna happen";
  if (n === 10) return "Okay, I see what you're doing. We'll see how patient you are.";
  return "Please, please try again";
}

for (let n = 0; n <= 75; n++) {
  assert.strictEqual(msgFor(n), expect(n), "line at tap " + n);
}

const table = app.slice(start, end);
assert(!table.includes("__mlpOpt"), "saved mood options cannot change the lines");
assert(!table.includes("silly"), "the silly override is gone");
assert(!app.includes("Extra silly"), "Extra silly option is gone");
assert(!app.includes("Stop around"), "How long option is gone");
assert(!app.includes('button:{n:"The Button",fields:'), "The Button options screen is gone");
assert(!app.includes("The button is just a button. Good pup."), "the tap 15 insert is gone");
assert(!app.includes("Bear says woof. Kenai says woof too."), "the tap 16 insert is gone");
assert(!app.includes("Still a button. Still free. Still yours."), "the tap 17 insert is gone");
assert(!app.includes("Let go in time."), "the old catalog blurb is gone");
assert(app.includes('mlp_button:["dotbtn","#1B4F3C","#E7F3EC","Just hit the button. Trust us."]'), "catalog blurb");

const hosts = [...app.matchAll(/\{host:"(Bear|Kenai)",mode:"button",outcome:"(\w+)",line:"((?:\\.|[^"\\])*)"\}/g)];
assert.strictEqual(hosts.length, 48, "Bear and Kenai still have Button lines");
const banned = /\b(answers?|guess(?:es)?|clues?|wins?|miss(?:es|ed)?|winning)\b/i;
for (const host of hosts) {
  assert(!banned.test(host[3]), host[3]);
}

const iifeAt = app.indexOf('function(){const e=[[0,0,"Hit the button"]');
let depth = 0;
let iifeEnd = -1;
for (let j = app.indexOf("{", iifeAt); j < app.length; j++) {
  if (app[j] === "{") depth++;
  else if (app[j] === "}") {
    depth--;
    if (depth === 0) { iifeEnd = j; break; }
  }
}
const iife = app.slice(iifeAt, iifeEnd);
assert(!iife.includes("AudioContext"), "the squeak uses the shared mixer");
assert(!iife.includes("finishDuel"), "I'm done does not open a win or lose result");
assert(iife.includes('setScene("modes")'), "I'm done returns to the menu");
assert(iife.includes('sfx("squeak")'), "a tap plays the shared squeak");
assert(app.includes('squeak(){osc("triangle"'), "squeak goes through osc and the Sound toggle");
assert(iife.includes("bear-80s-avatar.webp"), "Bear's portrait is on the button screen");
assert(iife.includes("kenai-80s-avatar.webp"), "Kenai's portrait is on the button screen");
assert(!iife.includes('fillStyle="#101114"'), "the procedural cartoon pup is gone");

assert(app.includes('loadAsset("mode_button","assets/modes/button.webp?v=0-6-28")'), "button tile cache");
assert(app.includes("assets/modes/fetch.webp?v=0-6-5"), "other mode tiles stay on their cache");
assert(!app.includes("button.webp?v=0-6-5"), "the old button tile url is gone");
assert(sw.includes("mlp-v0-6-28"), "service worker cache");
assert(sw.includes("assets/modes/button.webp?v=0-6-28"), "service worker button tile");
assert(sw.includes("assets/modes/fetch.webp?v=0-6-5"), "service worker leaves the other tiles");

console.log("button lines 0..75 and the options screen check passed");
