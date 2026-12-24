// Pixel comparison for visual-regression baselines (shared by the runner and its unit test).
import pixelmatch from "pixelmatch";
import { PNG } from "pngjs";

/**
 * Compares two PNG buffers. `threshold` is pixelmatch's per-pixel colour tolerance (0–1);
 * `maxDiffRatio` is the share of differing pixels still treated as a match (anti-aliasing noise).
 */
export function compareImages(baseline, actual, { threshold = 0.1, maxDiffRatio = 0.002 } = {}) {
  const expected = PNG.sync.read(baseline);
  const received = PNG.sync.read(actual);
  if (expected.width !== received.width || expected.height !== received.height) {
    return {
      status: "size-changed",
      diffPixels: Math.max(expected.width * expected.height, received.width * received.height),
      ratio: 1,
      detail: `${expected.width}×${expected.height} → ${received.width}×${received.height}`,
      diff: undefined,
    };
  }
  const { width, height } = expected;
  const diff = new PNG({ width, height });
  const diffPixels = pixelmatch(expected.data, received.data, diff.data, width, height, { threshold, includeAA: false });
  const ratio = diffPixels / (width * height);
  return { status: ratio <= maxDiffRatio ? "match" : "changed", diffPixels, ratio, detail: `${diffPixels} px (${(ratio * 100).toFixed(3)}%)`, diff: PNG.sync.write(diff) };
}
