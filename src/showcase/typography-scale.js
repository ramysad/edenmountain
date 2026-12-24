const ratioNames = new Map([
  [1.067, "Minor Second"],
  [1.125, "Major Second"],
  [1.2, "Minor Third"],
  [1.25, "Major Third"],
  [1.333, "Perfect Fourth"],
  [1.414, "Augmented Fourth"],
  [1.5, "Perfect Fifth"],
  [1.618, "Golden Ratio"],
]);

export function scaleRatioLabel(ratio) {
  const value = Number(ratio);
  const name = ratioNames.get(value);
  return name ? `${name} · ${value}` : String(ratio);
}