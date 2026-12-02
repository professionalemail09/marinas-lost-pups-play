/* Bear's portraits must have a real alpha channel. A flat dark backdrop
   used to sit in the corners and show up as a brown patch on dark screens. */
const assert = require("assert");
const path = require("path");
const { execFileSync } = require("child_process");

const root = path.join(__dirname, "..", "assets", "characters", "80s");
const script = `
from PIL import Image
import numpy as np, sys
root = sys.argv[1]
files = [
    "bear-80s-avatar.png", "bear-80s-avatar.webp",
    "bear-80s.png", "bear-80s.webp",
    "trio-80s.png", "trio-80s.webp",
]
backdrop = [np.array([15, 21, 17]), np.array([28, 31, 29])]
fails = []
for name in files:
    im = Image.open(root + "/" + name).convert("RGBA")
    a = np.array(im)
    h, w = a.shape[:2]
    al = a[:, :, 3]
    rgb = a[:, :, :3].astype(np.int16)
    dist = np.minimum(
        np.abs(rgb - backdrop[0]).sum(2),
        np.abs(rgb - backdrop[1]).sum(2))
    for x, y in ((0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)):
        if int(al[y, x]) != 0:
            fails.append(name + " corner %d,%d alpha %d" % (x, y, int(al[y, x])))
        comp = rgb[y, x] * (al[y, x] / 255.0) + np.array([14, 39, 37]) * (1 - al[y, x] / 255.0)
        if np.abs(comp - np.array([14, 39, 37])).max() > 1:
            fails.append(name + " corner composites darker than the screen")
    blocks = [(slice(0, 8), slice(0, 8)), (slice(0, 8), slice(-8, None)),
              (slice(-8, None), slice(0, 8)), (slice(-8, None), slice(-8, None))]
    for ys, xs in blocks:
        block_a = al[ys, xs]
        block_d = dist[ys, xs]
        if int(((block_a > 200) & (block_d <= 10)).sum()):
            fails.append(name + " opaque backdrop in a corner block")
    edge = np.zeros((h, w), bool)
    edge[:2, :] = True
    edge[:, :2] = True
    edge[:, -2:] = True
    if "avatar" not in name:
        edge[-2:, :] = True
    bad = int((edge & (al > 200) & (dist <= 10)).sum())
    if bad:
        fails.append(name + " opaque backdrop pixels on the edge: " + str(bad))
    if int(al[h // 2, w // 3]) < 200 and "trio" not in name:
        fails.append(name + " lost the dog in the middle of the portrait")
if fails:
    print("\\n".join(fails))
    sys.exit(1)
print("bear portraits have clear corners")
`;

execFileSync("python3", ["-c", script, root], { stdio: "inherit" });
assert.ok(true);
