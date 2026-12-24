import { describe, expect, it } from "vitest";
import { createTerrain, type MountainSample } from "../stories/5-patterns/eden-mountain-hero/landscape-terrain.js";

describe("mobile mountain framing", () => {
  it.each([844, 568])("enlarges the mountain 1.5 times around its summit at height %i", height => {
    const width = 360;
    const skyline = Uint16Array.from({ length: 360 }, (_, x) => 100 + Math.floor(Math.abs(x - 180) / 2));
    const image: MountainSample = {
      width: 360,
      height: 200,
      skyline,
      foothills: Math.max(...skyline),
      data: new Uint8ClampedArray(360 * 200 * 4).fill(100),
    };
    const columns = Math.ceil(width / 3.5);
    const front = createTerrain(width, height, image).slice(0, columns + 1);
    const point = front.reduce((closest, candidate) =>
      Math.abs(candidate.x - width * 0.25) < Math.abs(closest.x - width * 0.25) ? candidate : closest);
    const baseSpan = width * 2.2;
    const baseScale = Math.min(baseSpan / image.width, height * 0.22 / (image.foothills - 100));
    const baseX = width / 2 + (point.x - width / 2) / 1.5;
    const sourceX = Math.floor((baseX - (width / 2 - baseSpan / 2)) / baseSpan * image.width);
    const baseY = height * 0.84 - (image.foothills - skyline[sourceX]!) * baseScale;
    const summitY = height * 0.84 - (image.foothills - 100) * baseScale;

    expect(point.y).toBeCloseTo(summitY + (baseY - summitY) * 1.5, 5);
  });
});
