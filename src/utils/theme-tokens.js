import colors from "../../tokens/color.json" with { type: "json" };

export function contrastRatio(first, second) {
  const luminance = (hex) => {
    const color = hex.replace("#", "");
    const full = color.length === 3 ? [...color].map((c) => c + c).join("") : color;
    const rgb = [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16) / 255)
      .map((v) => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
  };
  const a = luminance(first), b = luminance(second);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

function mix(hex, target, amount) {
  const channels = (value) => value.match(/[a-f\d]{2}/gi).map((v) => parseInt(v, 16));
  return "#" + channels(hex).map((v, i) => Math.round(v * (1 - amount) + channels(target)[i] * amount).toString(16).padStart(2, "0")).join("");
}

export function createThemeVariables({ theme = "light", canvas = "default", primary, secondary } = {}) {
  const dark = theme === "dark";
  const palette = colors.primitive.solid;
  const text = dark ? "#f9fafb" : "#111827";
  const surface = dark ? "#1f2937" : "#ffffff";
  const muted = dark ? "#cbd5e1" : "#475569";
  const defaults = {
    primary: dark ? palette["brand-1"][300] : palette["brand-1"][600],
    secondary: dark ? palette["brand-2"][300] : palette["brand-2"][600],
  };
  for (const value of [primary, secondary]) {
    if (value !== undefined && !/^#[\da-f]{6}$/i.test(value)) throw new TypeError("Brand seeds must be six-digit hex colors");
  }
  const p = primary || defaults.primary;
  const s = secondary || defaults.secondary;
  const foreground = (bg) => contrastRatio(bg, "#ffffff") >= contrastRatio(bg, "#000000") ? "#ffffff" : "#000000";
  const background = { white: "#ffffff", warm: "#f3efe8", ink: "#0c1a25" }[canvas]
    || (dark ? "#111827" : "#ffffff");
  // Canvas changes are surface changes: text and neutral controls follow its luminance.
  const surfaceDark = contrastRatio(background, "#ffffff") > contrastRatio(background, "#111827");
  const canvasText = surfaceDark ? "#f9fafb" : "#111827";
  const vars = {};
  const set = (name, value) => { vars[`--${name}`] = value; };
  for (const [family, steps] of Object.entries(palette)) {
    const alias = { "brand-1": "brand-primary", "brand-2": "brand-secondary", "brand-3": "brand-tertiary" }[family]
      || (["success", "warning", "danger", "focus"].includes(family) ? `system-${family}` : family);
    for (const [step, value] of Object.entries(steps)) {
      set(`${family}-${step}`, value);
      set(`color-${alias}-${step}`, value);
    }
  }
  const semantic = {
    "brand-surface-strong": "#1e40af", "brand-text-on-strong": "#ffffff",
    "bg-default": background, "bg-surface": surface, "bg-surface-alt": dark ? "#293548" : "#f8ead5",
    "bg-warm": dark ? "#242b33" : "#f3efe8", "primary": p, "secondary": s,
    "tertiary": dark ? "#e9bd72" : "#ad7a2b", "accent": dark ? "#d8e4c2" : "#d8e4c2",
    "accent-soft": dark ? "#293b2e" : "#edf3e8", "text-main": canvasText,
    "text-muted": surfaceDark ? "#cbd5e1" : muted, "text-inverse": "#ffffff",
    "on-primary": foreground(p), "on-secondary": foreground(s), "on-tertiary": dark ? "#111827" : "#111827", "on-surface": text,
  };
  for (const [name, value] of Object.entries(semantic)) { set(name, value); set(`ds-${name}`, value); }
  const roles = {
    "color-surface-base": background, "color-text-base": canvasText, "color-text-muted": semantic["text-muted"],
    "color-surface-interactive": p, "color-surface-interactive-hover": mix(p, dark ? "#ffffff" : "#000000", 0.12),
    "color-text-on-interactive": foreground(p), "color-context-base": p,
    "color-surface-disabled": surfaceDark ? "#374151" : "#e5e7eb", "color-text-disabled": surfaceDark ? "#cbd5e1" : "#6b7280",
    "color-border-control": surfaceDark ? "#94a3b8" : "#64748b",
    "color-intent-focus": surfaceDark ? "#93c5fd" : "#1d4ed8",
    "color-intent-danger": dark ? "#fca5a5" : "#b91c1c",
    "color-intent-success": dark ? "#86efac" : "#15803d",
    "color-intent-warning": dark ? "#fcd34d" : "#92400e",
    "neutral-surface-primary": surface, "neutral-text-primary": text, "neutral-text-secondary": muted,
    "neutral-text-tertiary": muted, "neutral-border-primary": dark ? "#94a3b8" : "#64748b",
    "neutral-border-secondary": dark ? "#cbd5e1" : "#475569",
    "danger-text-primary": dark ? "#fca5a5" : "#b91c1c", "warning-text-primary": dark ? "#fcd34d" : "#92400e",
    "success-text-primary": dark ? "#86efac" : "#15803d",
  };
  for (const [name, value] of Object.entries(roles)) set(name, value);
  const families = { primary: p, secondary: s, destructive: roles["color-intent-danger"] };
  for (const [variant, bg] of Object.entries(families)) {
    for (const [state, amount] of Object.entries({ default: 0, hover: 0.12, pressed: 0.22 })) {
      const value = amount ? mix(bg, dark ? "#ffffff" : "#000000", amount) : bg;
      set(`action-${variant}-bg-${state}`, value);
      set(`action-${variant}-fg-${state}`, foreground(value));
      set(`action-${variant}-border-${state}`, value);
    }
  }
  for (const variant of ["tertiary", "ghost", "link"]) {
    for (const [state, value] of Object.entries({ default: "transparent", hover: surfaceDark ? "#374151" : "#e5e7eb", pressed: surfaceDark ? "#4b5563" : "#d1d5db" })) {
      set(`action-${variant}-bg-${state}`, value);
      set(`action-${variant}-fg-${state}`, canvasText);
      set(`action-${variant}-border-${state}`, variant === "tertiary" ? roles["color-border-control"] : "transparent");
    }
  }
  return vars;
}
