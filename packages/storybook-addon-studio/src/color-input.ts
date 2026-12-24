export type ColorFormat = "HEX" | "HSL" | "RGB";

const toHex = (channels: number[]) => `#${channels.map(channel => Math.round(channel).toString(16).padStart(2, "0")).join("")}`;

export function parseColorInput(text: string, format: ColorFormat): string | undefined {
  const input = text.trim();
  if (format === "HEX") return /^#[\da-f]{6}$/i.test(input) ? input.toLowerCase() : undefined;
  const number = "(\\d+(?:\\.\\d+)?)";
  const separator = "(?:\\s*,\\s*|\\s+)";
  const pattern = format === "RGB"
    ? new RegExp(`^rgb\\(\\s*${number}${separator}${number}${separator}${number}\\s*\\)$`, "i")
    : new RegExp(`^hsl\\(\\s*${number}(?:deg)?${separator}${number}%${separator}${number}%\\s*\\)$`, "i");
  const match = input.match(pattern);
  const tuple = input.match(new RegExp(`^\\(\\s*${number}\\s*,\\s*${number}\\s*,\\s*${number}\\s*\\)$`));
  const components = match || tuple;
  if (!components) return undefined;
  const first = Number(components[1]);
  const second = Number(components[2]);
  const third = Number(components[3]);
  if (format === "RGB") return [first, second, third].every(channel => channel <= 255) ? toHex([first, second, third]) : undefined;
  if (first > 360 || second > 100 || third > 100) return undefined;
  const saturation = second / 100;
  const lightness = third / 100;
  const amplitude = saturation * Math.min(lightness, 1 - lightness);
  return toHex([0, 8, 4].map(offset => {
    const hue = (offset + first / 30) % 12;
    return 255 * (lightness - amplitude * Math.max(-1, Math.min(hue - 3, 9 - hue, 1)));
  }));
}

export function formatColorInput(hex: string, format: ColorFormat): string {
  if (format === "HEX") return hex;
  const channels = [1, 3, 5].map(index => parseInt(hex.slice(index, index + 2), 16));
  if (format === "RGB") return `(${channels.join(",")})`;
  const red = parseInt(hex.slice(1, 3), 16) / 255;
  const green = parseInt(hex.slice(3, 5), 16) / 255;
  const blue = parseInt(hex.slice(5, 7), 16) / 255;
  const max = Math.max(red, green, blue);
  const min = Math.min(red, green, blue);
  const delta = max - min;
  const lightness = (max + min) / 2;
  const saturation = delta === 0 ? 0 : delta / (1 - Math.abs(2 * lightness - 1));
  let hue = delta === 0 ? 0 : max === red ? (green - blue) / delta : max === green ? (blue - red) / delta + 2 : (red - green) / delta + 4;
  hue = (hue * 60 + 360) % 360;
  const round = (value: number) => Number(value.toFixed(2));
  return `(${round(hue)},${round(saturation * 100)},${round(lightness * 100)})`;
}
