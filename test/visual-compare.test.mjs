import assert from "node:assert/strict";
import { test } from "node:test";
import { PNG } from "pngjs";
import { compareImages } from "../scripts/visual-compare.mjs";

function png(width, height, paint) {
  const image = new PNG({ width, height });
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const [r, g, b] = paint(x, y);
      const i = (y * width + x) * 4;
      image.data[i] = r;
      image.data[i + 1] = g;
      image.data[i + 2] = b;
      image.data[i + 3] = 255;
    }
  }
  return PNG.sync.write(image);
}

const white = () => [255, 255, 255];

test("identical screenshots match", () => {
  assert.equal(compareImages(png(40, 40, white), png(40, 40, white)).status, "match");
});

test("a visible change is reported with a diff image", () => {
  const changed = png(40, 40, (x, y) => (x < 20 && y < 20 ? [37, 99, 235] : [255, 255, 255]));
  const result = compareImages(png(40, 40, white), changed);
  assert.equal(result.status, "changed");
  assert.equal(result.diffPixels, 400);
  assert.ok(result.diff && result.diff.length > 0);
});

test("a single noisy pixel stays within tolerance", () => {
  const noisy = png(100, 100, (x, y) => (x === 50 && y === 50 ? [0, 0, 0] : [255, 255, 255]));
  assert.equal(compareImages(png(100, 100, white), noisy).status, "match");
});

test("a size change is reported without a pixel diff", () => {
  const result = compareImages(png(40, 40, white), png(40, 60, white));
  assert.equal(result.status, "size-changed");
  assert.equal(result.detail, "40×40 → 40×60");
});
