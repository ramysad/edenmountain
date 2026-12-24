export function sampleMountain(image: HTMLImageElement) {
  const sample = document.createElement("canvas");
  sample.width = 360;
  sample.height = Math.round(sample.width * image.naturalHeight / image.naturalWidth);
  const context = sample.getContext("2d");
  if (!context) return;
  context.drawImage(image, 0, 0, sample.width, sample.height);
  const { data, width, height } = context.getImageData(0, 0, sample.width, sample.height);
  const skyline = new Uint16Array(width);
  for (let x = 0; x < width; x++) {
    let y = 0;
    while (y < height && data[(y * width + x) * 4 + 3]! < 128) y++;
    skyline[x] = y;
  }
  return { data, width, height, skyline, foothills: Math.max(...skyline) };
}

export type MountainSample = NonNullable<ReturnType<typeof sampleMountain>>;

export type TerrainPoint = {
  x: number;
  y: number;
  radius: number;
  brightness: number;
  response: number;
  waveScale: number;
  mountain: number;
  sparkle: number;
  phaseX: number;
  phaseZ: number;
  marker?: HTMLElement;
};

export function createTerrain(width: number, height: number, image: MountainSample) {
  const compact = width <= 600;
  const peak = Math.min(...image.skyline);
  const relief = image.foothills - peak;
  const baseSpan = width * (compact ? 2.2 : 0.58);
  const baseScale = Math.min(baseSpan / image.width, height * 0.22 / relief);
  const zoom = 2;
  const span = baseSpan * zoom;
  const scale = baseScale * zoom;
  const peakFraction = image.skyline.indexOf(peak) / image.width;
  const summitX = compact ? width * 0.5 : width * 0.42 + baseSpan * peakFraction;
  const left = summitX - span * peakFraction;
  const horizon = compact
    ? height * 0.84 + (scale - baseScale) * relief
    : Math.max(height * 0.46, height * 0.19 + scale * relief);
  const columns = Math.min(360, Math.ceil(width / (compact ? 3.5 : 4.5)));
  const rows = compact ? 68 : 90;
  const points: TerrainPoint[] = [];
  for (let row = 0; row < rows; row++) {
    const depth = row / (rows - 1);
    const spread = 1 + 3 * depth ** 2;
    const ground = horizon + (height * 1.1 - horizon) * (0.2 * depth + 0.8 * depth ** 2);
    const edgeFade = Math.max(0, Math.min(1, (height - ground) / (height * 0.18)));
    for (let column = 0; column <= columns; column++) {
      const u = (column / columns - 0.5) * spread + 0.5;
      if (u < 0 || u > 1) continue;
      const x = u * width;
      const sourceX = Math.floor((x - left) / span * image.width);
      const ridge = image.skyline[sourceX];
      let y = ground;
      let mountain = 0;
      let light = 0;
      if (ridge !== undefined) {
        // Interpolate each column from the reference skyline into the moving grid.
        const edge = Math.min(1, sourceX / 24, (image.width - 1 - sourceX) / 24);
        const slope = Math.max(0, 1 - depth / 0.48);
        y -= (image.foothills - ridge) * scale * slope * edge;
        mountain = edge * Math.min(1, slope * 3);
        const sourceY = Math.min(image.height - 1, Math.round(image.foothills + (y - horizon) / scale));
        const offset = (sourceY * image.width + sourceX) * 4;
        light = (image.data[offset]! * 0.21 + image.data[offset + 1]! * 0.72 + image.data[offset + 2]! * 0.07) / 255;
      }
      const seed = Math.imul(row * (columns + 1) + column + 1, 2654435761) >>> 0;
      points.push({
        x, y, mountain, sparkle: seed / 0x100000000,
        radius: 0.48 + depth ** 3 * 1.65 + mountain * light * 0.68,
        brightness: 0.12 + depth * 0.26 + mountain * light * 0.8,
        response: (0.12 + 0.88 * depth ** 2) * (1 - mountain * 0.8),
        waveScale: (1 - mountain) * edgeFade,
        phaseX: u * 11 + depth * 8, phaseZ: u * 19 - depth * 5,
      });
    }
  }
  return points;
}
