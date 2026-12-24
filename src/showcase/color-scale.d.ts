export const SHADE_STEPS: number[];
export const STUDIO_SHADE_STEPS: number[];
export const OPACITY_STEPS: number[];
export const SYSTEM_COLORS: string[];
export function colorChannels(value: string): number[];
export function colorScale(seed: string, anchor?: number, steps?: number[]): { step: number; value: string; main: boolean }[];
export function nearestShade(value: string, shades: { step: number; value: string }[]): number | undefined;
export function swatchText(value: string, opacity?: number): string;
