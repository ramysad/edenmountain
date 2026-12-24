import { html, render, nothing } from "lit";
import { html as staticHtml, unsafeStatic } from "lit/static-html.js";
import { foundationSpecimen, specimenStyles, foundationPages } from "./specimens.js";
import { getSystem, normalizeSettings, componentViews } from "./systems.js";
import { foundationPalette, foundationTokens, foundationValues, sanitizeOverrides, solidColors } from "./foundations.js";
import { paletteControlErrors } from "./palette-controls.js";
import { contrastRatio } from "../utils/theme-tokens.js";
import { generateThemeCSS as solidTheme } from "../../solid-design-system/src/utils/theme-parser.js";
import "../components/solid-icon/solid-icon.js";

export function nativePreviewSettings(input = {}) {
  const settings = normalizeSettings(input);
  for (const property of ["value", "placeholder", "iconName", "label", "groupLabel"]) {
    if (typeof input[property] === "string") settings[property] = input[property];
  }
  const choices = {
    iconSize: ["sm", "md", "lg"], orientation: ["horizontal", "vertical"],
    typographyVariant: input.component === "Typography" ? ["display", "h1", "h2", "h3", "h4", "h5", "h6", "body", "caption", "label", "small", "tiny", "p", "code", "eyebrow", "display-sm", "display-md", "display-lg", "display-xl", "display-2xl"] : [],
    typographyAs: ["h1", "h2", "h3", "h4", "h5", "h6", "p", "span"],
  };
  for (const [property, options] of Object.entries(choices)) if (options.includes(input[property])) settings[property] = input[property];
  for (const property of ["rounded", "nativeDisabled", "nativeLoading", "nativeReadOnly"]) if (typeof input[property] === "boolean") settings[property] = input[property];
  if (["default", "error", "warning", "success"].includes(input.nativeStatus)) settings.nativeStatus = input.nativeStatus;
  return settings;
}

async function start() {
const system = getSystem(new URLSearchParams(location.search).get("system"));
const host = document.querySelector("#preview");
host.textContent = "";
let current = { settings: normalizeSettings(), section: "Overview", variant: "", overrides: {} };
let themeVars = {};
let ready = false;
const send = (type, extra = {}) => parent.postMessage({ type: `ds-showcase:${type}`, system: system.id, ...extra }, location.origin);

await import("../../solid-design-system/src/styles/theme.css");
await import("../../solid-design-system/src/styles/fonts.css");
await import("../../solid-design-system/src/components/button/solid-button.js");
await import("../../solid-design-system/src/components/solid-input/solid-input.js");
await import("../../solid-design-system/src/components/button-group/solid-button-group.js");
await import("../../solid-design-system/src/components/icon-button/solid-icon-button.js");
await import("../../solid-design-system/src/components/typpography/solid-typography.js");
const style = document.createElement("style");
style.textContent = `
  *{box-sizing:border-box}html,body{margin:0;min-height:0}body{background:var(--preview-canvas);color:var(--preview-text);font:1rem/1.5 var(--font-family-informative,system-ui,sans-serif)}
  #preview{padding:clamp(1rem,3vw,2rem);min-inline-size:0}h1,h2,h3,p{margin:0}h1{font-size:clamp(1.65rem,var(--font-size-h3,2.3rem),3.5rem);line-height:1.2;letter-spacing:-.03em}h2{font-size:1.05rem}h3{font-size:.82rem}
  .eyebrow{font-size:.65rem;font-weight:750;letter-spacing:.12em;text-transform:uppercase;color:var(--preview-muted)}.intro{display:grid;gap:.65rem;margin-block-end:1.7rem}.intro p{max-width:56ch;color:var(--preview-muted);font-size:.9rem}
  .row{display:flex;align-items:center;flex-wrap:wrap;gap:var(--preview-gap,1rem)}.stack{display:grid;gap:var(--preview-gap,1rem)}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,14rem),1fr));gap:var(--preview-gap,1rem)}
  .surface{padding:1.2rem;border:1px solid var(--preview-line);border-radius:var(--preview-radius,var(--radius-md,.5rem));background:var(--preview-surface);min-inline-size:0}.surface>h2,.surface>h3{margin-block-end:1rem}.muted{color:var(--preview-muted);font-size:.78rem}.sample{padding:1rem 0;min-block-size:5rem;display:flex;align-items:center;justify-content:center;gap:.75rem;flex-wrap:wrap}
  .chip{font: .64rem/1.5 ui-monospace,monospace;color:var(--preview-muted);border:1px solid var(--preview-line);border-radius:99px;padding:.2rem .5rem}.swatch{block-size:4rem;border-radius:.25rem;margin-block-end:.6rem}.token{font:.67rem/1.5 ui-monospace,monospace;overflow-wrap:anywhere;color:var(--preview-muted)}
  .field{display:block;min-inline-size:0;inline-size:min(100%,26rem)}.large-type{font-family:var(--font-family-expressive,var(--font-family-informative));font-size:clamp(2rem,var(--font-size-h2,3.4rem),4.5rem);line-height:1.2;overflow-wrap:anywhere}.actions{display:flex;flex-wrap:wrap;gap:.75rem}.pattern-form{display:grid;gap:1.3rem;max-inline-size:32rem}.status{min-height:1.5em;font-size:.78rem;color:var(--preview-muted)}
  .field-grid{grid-template-columns:repeat(auto-fit,minmax(min(100%,16rem),1fr))}.palette-grid{grid-template-columns:repeat(6,minmax(0,1fr))}@media(max-width:650px){.palette-grid{grid-template-columns:repeat(3,minmax(0,1fr))}}@media(max-width:350px){.palette-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
  .state-name{font-size:.7rem;font-weight:650;color:var(--preview-muted);margin-block-end:.75rem}code{overflow-wrap:anywhere}.contrast{font-size:.75rem;padding:.75rem;background:var(--preview-surface);border:1px solid var(--preview-line);border-radius:.4rem}
  html[data-motion="reduce"] *,html[data-motion="reduce"] *::before,html[data-motion="reduce"] *::after{scroll-behavior:auto!important;animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important}
  @media(prefers-reduced-motion:reduce){*,*::before,*::after{scroll-behavior:auto;animation-duration:0s!important;transition:none!important}}
`;
style.textContent += `
  #preview{padding:clamp(1.25rem,4vw,3rem)}.intro{padding:.75rem 0 1.75rem;margin-bottom:1.75rem;border-bottom:1px solid var(--preview-line);gap:1rem}.intro h1{font:var(--specimen-heading-weight,400) clamp(2.8rem,5vw,4rem)/1.08 var(--font-family-expressive,Georgia,serif);letter-spacing:var(--specimen-heading-tracking,-.04em)}.intro p{font-size:.85rem;line-height:1.8;max-width:48ch}.eyebrow{font-size:.58rem;letter-spacing:.12em;font-weight:500}.surface{padding:1.5rem}.surface>h2{font-weight:500;font-size:.85rem}.large-type{font-weight:400}.sample{min-height:11rem;padding:2rem 0}.chip{border-radius:3px;font-size:.57rem}.swatch{border-radius:0}.editorial-hero{padding:1rem 0 2.25rem;display:grid;gap:1.5rem}.editorial-hero h1{font:var(--specimen-heading-weight,400) clamp(3rem,7vw,5.5rem)/1.04 var(--font-family-expressive,Georgia,serif);letter-spacing:var(--specimen-heading-tracking,-.04em);max-width:12ch}.editorial-hero .description{max-width:44ch;color:var(--preview-muted);font-size:.9rem;line-height:1.8}.editorial-rule{display:flex;justify-content:space-between;gap:1rem;padding:1rem 0;border-top:1px solid var(--preview-line);font-size:.6rem;letter-spacing:.08em;text-transform:uppercase;color:var(--preview-muted);margin-bottom:2rem}.overview-palette{margin:2.5rem 0}.overview-palette .section-heading{margin-bottom:1rem}.overview-palette .swatch{height:75px}.index-actions{display:flex;gap:1rem;flex-wrap:wrap;margin-top:2rem}.index-actions button{font: .7rem/1.5 inherit;padding:.6rem 0;border:0;border-bottom:1px solid var(--preview-muted);color:var(--preview-text);background:none;cursor:pointer}.index-actions button:focus-visible{outline:2px solid var(--focus-ring-color);outline-offset:4px}.sample>.stack{min-inline-size:0;max-inline-size:100%}.component-note{border-top:1px solid var(--preview-line);padding:1.5rem 0 0;margin-top:2rem;display:grid;grid-template-columns:110px minmax(0,1fr);gap:1.5rem}.component-note h2{font-size:.7rem;font-weight:500}.component-note p{font-size:.78rem;color:var(--preview-muted);max-width:48ch;line-height:1.8}
  @media(max-width:650px){.editorial-hero h1{font-size:3.2rem}.editorial-rule{font-size:.52rem;flex-wrap:wrap}.component-note{grid-template-columns:1fr;gap:.75rem}.sample{min-height:9rem}.surface{padding:1.1rem}.intro h1{font-size:2.8rem}}
`;
style.textContent += `
  .surface{color:var(--preview-surface-text)}.spec-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,13rem),1fr))}
  .spec{margin:0;padding:1.5rem 1.25rem 1.25rem 0;display:grid;align-content:start;grid-template-rows:minmax(6.5rem,auto) auto;gap:1rem;min-inline-size:0;border-bottom:1px solid var(--preview-line)}
  .spec-stage{display:flex;align-items:center;min-inline-size:0}.spec-content{display:flex;align-items:center;flex-wrap:wrap;gap:.75rem;min-inline-size:0;max-inline-size:100%}.spec-content>.stack,.spec-content>.field{inline-size:100%}.spec-content:has(>.stack,>.field){inline-size:100%}
  .spec figcaption{display:grid;gap:.25rem}.spec figcaption strong{font-size:.75rem;font-weight:600}.spec figcaption code,.spec figcaption span{font:.6rem/1.5 ui-monospace,monospace;color:var(--preview-muted);overflow-wrap:anywhere}
  .form-foot{display:grid;gap:.35rem}.status:empty{min-height:0}.intro p,.component-note p,.description,.spec figcaption>*,.demo-note{unicode-bidi:plaintext;text-align:match-parent}.spec-wide{grid-column:1/-1}.token-dot{display:inline-block;inline-size:.7rem;block-size:.7rem;border-radius:50%;vertical-align:-.1rem;margin-inline-end:.35rem;box-shadow:inset 0 0 0 1px rgb(15 23 42/.2)}
  .narrow{inline-size:min(100%,15rem)}.a11y-report{margin:0;display:grid;grid-template-columns:auto minmax(0,1fr);gap:.2rem .75rem;font:.62rem/1.5 ui-monospace,monospace;color:var(--preview-muted)}.a11y-report dt{color:var(--preview-surface-text)}.a11y-report dd{margin:0;overflow-wrap:anywhere}
  .demo-note{font-size:.7rem;color:var(--preview-muted);margin-block-start:1rem}
`;
style.textContent += specimenStyles;
style.textContent += `
  .typography-specimen .specimen-heading { border-block-end: 0; }
  .typography-specimen .typeface-card__face { display: grid; grid-template-rows: minmax(0, 1fr) auto; align-content: stretch; gap: .75rem; min-block-size: 15rem; padding: 1.5rem 1rem; border: 1px solid var(--preview-line); border-radius: var(--preview-radius, .5rem); background: var(--preview-surface); box-shadow: 0 .25rem .75rem rgb(0 0 0 / .08); text-align: center; }
  .typography-specimen .typeface-card__letters { align-self: center; justify-self: center; padding-block: 0; }
  .typography-specimen .typeface-card__name { font-weight: 600; }
  .typography-specimen .type-scale-facts { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 1rem 2rem; margin: 0 0 2rem; padding-block-end: 1.5rem; border-block-end: 1px solid var(--preview-line); font-variant-numeric: tabular-nums; }
  .typography-specimen .type-scale-facts > div { display: flex; align-items: baseline; gap: .6rem; min-inline-size: 0; }
  .typography-specimen .type-scale-facts dt { color: var(--preview-muted); font: 400 .75rem/1.5 system-ui, sans-serif; white-space: nowrap; }
  .typography-specimen .type-scale-facts dd { margin: 0; font: 600 .95rem/1.5 system-ui, sans-serif; white-space: nowrap; }
  .typography-specimen .type-style-row { grid-template-columns: 8rem minmax(0, 1fr); gap: 1.5rem; padding-block: 1.5rem; border-block-start: 1px solid var(--preview-line); }
  .typography-specimen .type-style-row:first-of-type { border-block-start: 0; }
  .typography-specimen .type-style-sample { border-inline-start: 0; padding-inline-start: 0; }
  @media (max-width: 650px) { .typography-specimen .type-scale-facts { grid-template-columns: 1fr; gap: .75rem; } .typography-specimen .type-style-row { grid-template-columns: minmax(0, 1fr); gap: .75rem; } }
`;
document.head.append(style);

const hex = (value) => { if (/^#[\da-f]{3}$/i.test(value)) return "#" + [...value.slice(1)].map((x) => x + x).join(""); return value; };
const onColor = (bg) => contrastRatio(bg, "#000000") >= contrastRatio(bg, "#ffffff") ? "#000000" : "#ffffff";
function contextVars(context, source = themeVars) {
  const vars = source; const dark = source.dark;
  const out = {};
  const palette = context === "secondary" ? "brand-2" : context === "tertiary" ? "brand-3" : context === "system" ? "slate" : context === "brand" ? "brand-1" : context;
  const base = hex(vars[`--${palette}-${dark ? "300" : "600"}`] || "#2563eb");
  const onBase = onColor(base);
  const mix = (color, amount) => "#" + [1,3,5].map(index => Math.round(parseInt(color.slice(index,index+2),16) * (1-amount) + (onBase === "#ffffff" ? 0 : 255) * amount).toString(16).padStart(2,"0")).join("");
  Object.assign(out, { "--color-context-base": base, "--color-context-on-base": onBase, "--color-context-hover": mix(base,.1), "--color-context-active": mix(base,.2),
    "--color-context-subtle": dark ? "#374151" : "#e5e7eb", "--color-context-muted": dark ? "#4b5563" : "#d1d5db" });
  const backgrounds = [vars["--preview-surface"], out["--color-context-subtle"], out["--color-context-muted"]];
  let actionText = base;
  for (let amount = 0; amount <= 1 && backgrounds.some(bg => contrastRatio(actionText, bg) < 4.5); amount += .05) {
    actionText = "#" + [1,3,5].map(index => Math.round(parseInt(base.slice(index,index+2),16) * (1-amount) + (dark ? 255 : 0) * amount).toString(16).padStart(2,"0")).join("");
  }
  out["--color-context-text"] = actionText; out["--color-context-border"] = actionText;
  for (const state of ["default", "hover", "pressed"]) for (const [part, value] of Object.entries({ bg: state === "hover" ? out["--color-context-hover"] : state === "pressed" ? out["--color-context-active"] : base, fg: onBase, border: base })) out[`--button-primary-${part}-${state}`] = value;
  for (const state of ["default", "hover", "pressed"]) for (const variant of ["tertiary", "ghost"]) { out[`--button-${variant}-fg-${state}`] = actionText; if (variant === "tertiary") out[`--button-${variant}-border-${state}`] = actionText; }
  return out;
}
const styleOf = (vars) => Object.entries(vars).map(([name, value]) => `${name}:${value}`).join(";");
function applyTheme(settings, overrides) {
  let semantic = {};
  const root = document.documentElement;
  root.className = "";
  root.dataset.theme = settings.theme; root.dataset.motion = settings.motion; root.lang = settings.locale; root.dir = settings.locale === "ar" ? "rtl" : "ltr";
  root.style.cssText = "";
  const dark = settings.theme === "dark";
  const foundations = foundationValues("solid", overrides);
  const data = structuredClone(solidColors);
  for (const token of foundationTokens("solid").filter((token) => token.path[0] === "primitive")) {
    if (!overrides[token.name]) continue;
    let node = data; for (const key of token.path.slice(0, -1)) node = node[key];
    node[token.path.at(-1)] = overrides[token.name];
  }
  let vars = solidTheme(data, settings.theme);
  semantic = { ...vars };
  vars = { ...foundations, ...vars, ...overrides };
  // Resolved aliases follow edited primitives for all non-color foundations.
  for (const token of foundationTokens(system.id)) if (token.category !== "Colors") vars[token.name] = foundations[token.name];
  const themeCanvas = vars["--neutral-surface-primary"] || (dark ? "#111827" : "#f9fafb");
  const canvas = { white: "#ffffff", warm: "#f3efe8", ink: "#0c1a25" }[settings.canvas] || themeCanvas;
  const darkCanvas = settings.canvas === "ink" || (settings.canvas === "default" && dark);
  const text = dark ? "#f9fafb" : "#111827";
  const muted = dark ? "#cbd5e1" : "#475569";
  Object.assign(vars, {
    "--preview-canvas": canvas, "--preview-text": darkCanvas ? "#f9fafb" : "#111827", "--preview-surface-text": text, "--preview-surface": dark ? "#1f2937" : "#ffffff",
    "--preview-muted": darkCanvas ? "#cbd5e1" : "#475569", "--preview-line": darkCanvas ? "#64748b" : "#cbd5e1",
    "--specimen-heading-weight": "400", "--specimen-heading-tracking": "-.035em",
    "--preview-gap": settings.density === "compact" ? ".65rem" : "1rem", "--font-size-base": `${settings.baseSize}px`,
    "--color-text-base": text, "--color-text-secondary": muted, "--color-text-tertiary": muted,
    "--neutral-text-primary": text, "--neutral-text-secondary": muted, "--neutral-text-tertiary": muted,
    "--danger-text-primary": dark ? "#fca5a5" : "#b91c1c", "--warning-text-primary": dark ? "#fcd34d" : "#92400e", "--success-text-primary": dark ? "#86efac" : "#15803d",
    "--focus-ring-color": dark ? "#93c5fd" : "#1d4ed8", "--color-intent-focus": dark ? "#93c5fd" : "#1d4ed8",
  });
  if (settings.motion === "reduce") Object.assign(vars, {
    "--motion-duration-instant": "0ms", "--motion-duration-fast": "0ms", "--motion-duration-normal": "0ms", "--motion-duration-slow": "0ms",
    "--motion-duration-loading": "0ms", "--motion-duration-reveal": "0ms",
  });
  const font = { system: 'system-ui,sans-serif', lato: '"Lato",sans-serif', arabic: '"Noto Sans Arabic",Tahoma,sans-serif', serif: 'Georgia,serif', mono: 'ui-monospace,monospace' }[settings.font];
  const enInfo = settings.fontInformative || font || foundations["--font-family-informative"] || 'system-ui,sans-serif';
  const enExpressive = settings.fontExpressive || font || foundations["--font-family-expressive"] || enInfo;
  const arInfo = settings.fontArabicInformative || font || foundations["--font-family-ar-informative"] || foundations["--font-family-arabic"] || '"Noto Sans Arabic",Tahoma,sans-serif';
  const arExpressive = settings.fontArabicExpressive || font || foundations["--font-family-ar-expressive"] || arInfo;
  Object.assign(vars, { "--specimen-informative-en": enInfo, "--specimen-expressive-en": enExpressive,
    "--specimen-informative-ar": arInfo, "--specimen-expressive-ar": arExpressive,
    "--font-family-informative": settings.locale === "ar" ? arInfo : enInfo,
    "--font-family-expressive": settings.locale === "ar" ? arExpressive : enExpressive,
    "--font-family-ar-informative": arInfo, "--font-family-ar-expressive": arExpressive });
  if (settings.ratio !== "brand") {
    vars["--font-ratio-active"] = settings.ratio;
    for (let step = 1; step <= 6; step++) {
      vars[`--font-size-h${7-step}`] = `${Number(settings.ratio) ** step}rem`;
      vars[`--font-size-step-${step}`] = `${Number(settings.ratio) ** step}rem`;
      vars[`--design-system-type-step-${step}`] = `${Number(settings.ratio) ** step}rem`;
    }
  }
  const radius = { square: "0px", soft: "8px", pill: "999px" }[settings.radius];
  if (radius) for (const key of ["--radius-sm", "--radius-md", "--radius-lg", "--radius-pill", "--preview-radius", "--button-radius-start-start", "--button-radius-start-end", "--button-radius-end-start", "--button-radius-end-end"]) vars[key] = radius;
  if (settings.radius === "pill") vars["--preview-radius"] = "1.5rem";
  const padding = { small: ["12px", "8px"], medium: ["16px", "12px"], large: ["24px", "16px"] }[settings.padding];
  if (padding) for (const size of ["sm", "md", "lg"]) { vars[`--component-padding-text-${size}`] = padding[0]; vars[`--component-padding-icon-${size}`] = padding[1]; }
  // An explicit Token overrides edit is more specific than a toolbar preset, so it is applied last.
  for (const name of Object.keys(overrides)) if (name in foundations) vars[name] = foundations[name];
  themeVars = { ...vars, dark };
  Object.assign(vars, contextVars(settings.context));
  const base = vars["--color-context-base"];
  for (const [name, value] of Object.entries(vars)) root.style.setProperty(name, value);
  root.style.fontSize = `${settings.baseSize}px`;
  document.body.dataset.density = settings.density;
  document.documentElement.dataset.showcaseIconLibrary = settings.iconLibrary;
  document.documentElement.dataset.iconLibrary = settings.iconLibrary === "brand" ? "phosphor" : settings.iconLibrary;
  window.dispatchEvent(new CustomEvent("solid-icon-library-change"));
  return { canvas, base, foreground: onColor(base), semantic };
}

function button(label, overrides = {}) {
  const s = { ...current.settings, ...overrides };
  const tag = unsafeStatic(system.buttonTag);
  const disabled = overrides.state === undefined ? s.nativeDisabled ?? s.state === "disabled" : s.state === "disabled";
  const loading = overrides.state === undefined ? s.nativeLoading ?? s.state === "loading" : s.state === "loading";
  return staticHtml`<${tag} variant=${system.appearances[s.appearance]} size=${s.size} density=${s.density} padding=${s.padding}
    leading-icon=${s.leading ? s.leadingIcon : ""} trailing-icon=${s.trailing ? s.trailingIcon : ""} icon-weight=${s.iconWeight}
    ?disabled=${disabled} ?loading=${loading} type="button" @click=${activate}>${label}</${tag}>`;
}
const fieldMessages = { error: "Enter a valid email address.", warning: "Check this address before continuing.", success: "Email address verified." };
function input(overrides = {}) {
  const s = { ...current.settings, ...overrides };
  const disabled = overrides.fieldState === undefined ? s.nativeDisabled ?? s.fieldState === "disabled" : s.fieldState === "disabled";
  const readonly = overrides.fieldState === undefined ? s.nativeReadOnly ?? s.fieldState === "readonly" : s.fieldState === "readonly";
  if (overrides.fieldState === undefined && s.nativeStatus !== undefined) s.fieldState = s.nativeStatus;
  const tag = unsafeStatic(system.inputTag);
  const type = s.type || "email";
  const helper = s.message || fieldMessages[s.fieldState] || s.helperText;
  const value = s.value ?? (["success","warning"].includes(s.fieldState) ? "alex@example.com" : s.fieldState === "error" ? "alex@" : "");
  const leadingIcon = s.leading ? (s.icon || "envelope") : "";
  return staticHtml`<div class="field"><${tag} label=${s.fieldLabel} placeholder=${s.placeholder ?? "name@example.com"} type=${type} name=${type} .value=${value}
    size=${s.size} density=${s.density} padding=${s.padding} state=${s.fieldState} .helperText=${helper} .helpText=${s.fieldState === "error" ? "" : helper} .error=${s.fieldState === "error" ? helper : ""}
    .leadingIcon=${leadingIcon} .trailingIcon=${s.trailing ? "check" : ""} .iconWeight=${s.iconWeight}
    ?disabled=${disabled} ?readonly=${readonly} .readonly=${readonly}></${tag}></div>`;
}
function activate(event) {
  const target = event.currentTarget;
  if (target.disabled || target.loading) return;
  const status = target.closest("section")?.querySelector('[role="status"]') || host.querySelector('[role="status"]');
  if (status) status.textContent = current.settings.locale === "ar" ? "إجراء تجريبي فقط — لم يتم حفظ أو إرسال أي بيانات." : "Demo only — nothing was saved or sent.";
}
const title = (value) => value.charAt(0).toUpperCase() + value.slice(1);
const spec = (caption, meta, content, attrs = {}) => html`<figure class=${`spec ${attrs.wide ? "spec-wide" : ""}`}><div class="spec-stage"><div class="spec-content" style=${attrs.style || ""} dir=${attrs.dir || nothing} lang=${attrs.lang || nothing}>${content}</div></div><figcaption><strong>${caption}</strong>${[meta].flat().filter(Boolean).map((line) => html`<code>${line}</code>`)}</figcaption></figure>`;
const iconWeightsFor = (library) => ({ brand: system.iconWeights, phosphor: system.iconWeights, fontawesome: ["regular", "solid"], heroicons: ["regular", "solid", "mini"], "material-symbols": ["regular", "outline", "rounded", "sharp"] }[library] || []);
function buttonView(view) {
  const s = current.settings;
  const ar = s.locale === "ar";
  const label = ar && s.label === "Save changes" ? "حفظ التغييرات" : s.label;
  if (view === "appearances") return ["filled", "outlined", "ghost"].map((appearance) => spec(title(appearance), `variant="${system.appearances[appearance]}"`, button(label, { appearance })));
  if (view === "sizes") return ["small", "medium", "large"].map((size) => spec(title(size), `size="${size}"`, button(label, { size })));
  if (view === "padding") return ["auto", "small", "medium", "large"].map((padding) => spec(padding === "auto" ? "Automatic" : title(padding), [`padding="${padding}"`, padding === "auto" ? "Follows the size" : "Explicit text and icon padding"],
    html`<div class="stack">${button(label, { padding, leading: false, trailing: false })}${button(label, { padding, leading: true })}</div>`));
  if (view === "contexts") return system.contexts.map((context) => { const vars = contextVars(context); return spec(title(context), [`${vars["--color-context-base"]} on ${vars["--color-context-on-base"]}`],
    button(label), { style: styleOf(vars) }); });
  if (view === "icons") {
    const library = s.iconLibrary;
    const weights = iconWeightsFor(library);
    return [
      spec("Leading", `leading-icon="${s.leadingIcon}"`, button(label, { leading: true, trailing: false })),
      spec("Trailing", `trailing-icon="${s.trailingIcon}"`, button(label, { leading: false, trailing: true })),
      spec("Both", "Gap follows the size token", button(label, { leading: true, trailing: true })),
      spec(`Weights — ${library === "brand" ? "Phosphor (brand default)" : library}`,
        weights.length ? `${weights.length} weights; family from the Icon library toolbar` : "This family has a single weight",
        html`<div class="row">${(weights.length ? weights : [s.iconWeight]).map((iconWeight) => button(weights.length ? iconWeight : label, { iconWeight, leading: true, trailing: false, appearance: "outlined", size: "small" }))}</div>`, { wide: true }),
    ];
  }
  if (view === "states") {
    const vars = contextVars(s.context);
    const dot = (value) => html`<span class="token-dot" style=${`background:${value}`}></span>${value}`;
    return [
      spec("Default", "Rest state", button(label, { state: "default" })),
      spec("Hover", html`${dot(vars["--color-context-hover"])} — point at the button`, button(label, { state: "default" })),
      spec("Pressed", html`${dot(vars["--color-context-active"])} — press and hold`, button(label, { state: "default" })),
      spec("Focus", "Tab to the button; the ring uses the focus token", button(label, { state: "default" })),
      spec("Disabled", "Native disabled; not focusable", button(label, { state: "disabled" })),
      spec("Loading", "aria-busy; label kept as the accessible name; clicks ignored", button(label, { state: "loading" })),
    ];
  }
  if (view === "content") return [
    spec("Long label", "Wraps inside a 15rem column", html`<div class="narrow">${button("Save changes and send the request for review and follow-up")}</div>`),
    spec("Arabic / RTL", 'dir="rtl" lang="ar"', html`<div class="narrow">${button("حفظ التغييرات وإرسال الطلب للمراجعة والمتابعة")}</div>`, { dir: "rtl", lang: "ar" }),
    spec("RTL with icons", ["Icons sit at the inline start and end", "Directional icons are chosen for RTL: arrow-left"], button("التالي", { leading: true, trailing: true, trailingIcon: "arrow-left" }), { dir: "rtl", lang: "ar" }),
  ];
  return null;
}
function inputView(view) {
  const s = current.settings;
  if (view === "field-states") return ["default", "error", "warning", "success", "disabled", "readonly"].map((fieldState) => spec(title(fieldState), fieldState === "error" ? 'aria-invalid="true"' : fieldState === "disabled" || fieldState === "readonly" ? fieldState : `state="${fieldState}"`, input({ fieldState })));
  if (view === "field-sizes") return [
    ...["small", "medium", "large"].map((size) => spec(title(size), `size="${size}"`, input({ size }))),
    ...["small", "medium", "large"].map((padding) => spec(`Padding ${padding}`, `padding="${padding}"`, input({ padding }))),
  ];
  if (view === "field-icons") return [
    spec("No icon", "", input({ leading: false, trailing: false })),
    spec("Leading", "envelope", input({ leading: true, trailing: false })),
    spec("Trailing", "check", input({ leading: false, trailing: true })),
    spec("Both", "envelope + check", input({ leading: true, trailing: true })),
  ];
  if (view === "direction") {
    const ar = { fieldState: "default", leading: true, trailing: false };
    return [
      spec("Name (Arabic text)", "dir follows the page: rtl", input({ ...ar, type: "text", fieldLabel: "الاسم الكامل", placeholder: "اكتب اسمك", value: "سارة أحمد", message: "كما يظهر في الهوية.", icon: "user" }), { dir: "rtl", lang: "ar" }),
      spec("Email", 'type="email" keeps dir="ltr"', input({ ...ar, type: "email", fieldLabel: "البريد الإلكتروني", value: "sara@example.com", message: "سنستخدمه للتواصل فقط.", icon: "envelope" }), { dir: "rtl", lang: "ar" }),
      spec("URL", 'type="url" keeps dir="ltr"', input({ ...ar, type: "url", fieldLabel: "الموقع الإلكتروني", placeholder: "https://", value: "https://example.com/ar", message: "رابط كامل يبدأ بـ https.", icon: "globe" }), { dir: "rtl", lang: "ar" }),
      spec("Telephone", 'type="tel" keeps dir="ltr"', input({ ...ar, type: "tel", fieldLabel: "رقم الهاتف", placeholder: "+971", value: "+971 50 123 4567", message: "مع رمز الدولة.", icon: "phone" }), { dir: "rtl", lang: "ar" }),
    ];
  }
  if (view === "accessibility") return ["default", "error"].map((fieldState) => spec(fieldState === "error" ? "Error message" : "Helper text", "Read from the rendered shadow DOM",
    html`<div class="stack">${input({ fieldState })}<dl class="a11y-report" data-a11y-report></dl></div>`));
  return null;
}
function componentExample() {
  const s = current.settings;
  const ar = s.locale === "ar";
  if (s.component === "Input") return input();
  if (s.component === "Icon") {
    const tag = unsafeStatic(system.iconTag);
    const name = s.iconName ?? s.leadingIcon ?? "star";
    return staticHtml`<${tag} name=${name} size=${s.iconSize ?? "lg"} weight=${s.iconWeight} aria-hidden="true"></${tag}><span>${name}</span>`;
  }
  if (s.component === "Icon button" && system.id === "solid") return html`<solid-icon-button icon=${s.leading ? s.leadingIcon : ""} aria-label=${s.label || "Add item"} icon-weight=${s.iconWeight} size=${s.size} padding=${s.padding} variant=${system.appearances[s.appearance]} ?rounded=${s.rounded} ?disabled=${s.nativeDisabled ?? s.state === "disabled"} ?loading=${s.nativeLoading ?? s.state === "loading"} @click=${activate}></solid-icon-button>`;
  if (s.component === "Typography") {
    const tag = unsafeStatic("solid-typography");
    if (current.variant !== "hierarchy") return staticHtml`<${tag} variant=${s.typographyVariant ?? "h2"} as=${s.typographyAs || nothing}>${s.label}</${tag}>`;
    return staticHtml`<div class="stack"><${tag} variant="h2">${s.label}</${tag}><${tag} variant="body">${ar ? "تصميم متماسك لكل تفاصيل التجربة." : "A clear hierarchy for every part of the experience."}</${tag}><${tag} variant="caption">Caption · Supporting content</${tag}></div>`;
  }
  if (s.component === "Button group") {
    const tag = unsafeStatic("solid-button-group");
    return staticHtml`<${tag} class="actions" orientation=${s.orientation ?? "horizontal"} role="group" aria-label=${s.groupLabel ?? "Document actions"}>${button(s.label)}${button("Save as", { appearance: "outlined" })}${button("Cancel", { appearance: "ghost" })}</${tag}>`;
  }
  return button(ar && s.label === "Save changes" ? "حفظ التغييرات" : s.label);
}
function scene() {
  const s = current.settings;
  const ar = s.locale === "ar";
  if (current.section === "Foundations") return html`<div lang="en">${foundationSpecimen(system, current)}</div>`;
  if (current.section === "Components") {
    const component = s.component;
    const matrix = component === "Button" ? buttonView(current.variant) : component === "Input" ? inputView(current.variant) : null;
    return html`<header class="intro"><p class="eyebrow">Components / ${component}</p><h1>${component}</h1><p>${component === "Button" ? "A clear action, with just the right emphasis. Explore appearance, scale, icons and every interaction state." : component === "Input" ? "Thoughtful form details, from the first keystroke to validation and feedback." : "A closer look at the shape, rhythm and details of this component."}</p></header>${matrix ? html`<section class="surface"><div class="spec-grid">${matrix}</div>${component === "Button" ? html`<p class="status" role="status"></p><p class="demo-note">Demo actions only. Nothing is saved or sent.</p>` : nothing}</section>` : html`<section class="surface"><div class="sample">${componentExample()}</div><p class="status" role="status"></p></section>`}<section class="component-note"><h2>In practice</h2><p>${component === "Button" ? "Use a filled action for the main task, an outline for an alternative, and a ghost action for quieter choices. Keep labels specific and concise." : component === "Input" ? "Keep the field label visible. Use helper text for guidance, and specific messages to explain how to correct an error." : "Use the system’s foundations to keep this component consistent with the rest of the experience."}</p></section>`;
  }
  if (current.section === "Patterns") return html`<header class="intro"><p class="eyebrow">Patterns / Composed from native components</p><h1>${ar ? "التصميم في سياقه" : "See the system in use."}</h1><p>A settings form and action row composed from ${system.title} components.</p></header><section class="surface pattern-form"><div><h2>Profile settings</h2><p class="muted">Keep your contact details up to date.</p></div>${input()}<div class="actions" role="group" aria-label="Profile actions">${button(ar ? "حفظ التغييرات" : s.label)}${button(ar ? "إلغاء" : "Cancel", { appearance: "ghost", leading: false, trailing: false })}</div><div class="form-foot"><p role="status" class="status"></p><p class="demo-note">Demo form. Nothing is saved or sent.</p></div></section>`;
  if (current.section === "Review") return html`<header class="intro"><p class="eyebrow">Review / Content and state coverage</p><h1>${ar ? "مراجعة الحالات" : "Inspect the details."}</h1><p>Compare variants, sizes, disabled/loading actions and field states. Use Tab to inspect native focus behavior.</p></header><div class="stack"><section class="surface"><h2>Action hierarchy</h2><div class="row">${["filled", "outlined", "ghost"].map((appearance) => button(title(appearance), { appearance }))}</div></section><section class="surface"><h2>Sizes</h2><div class="row">${["small", "medium", "large"].map((size) => button(title(size), { size }))}</div></section><section class="surface"><h2>Action states</h2><div class="row">${["default", "disabled", "loading"].map((state) => button(state === "default" ? "Ready" : state === "disabled" ? "Unavailable" : "Saving", { state }))}</div></section><section class="surface"><h2>Field states</h2><div class="grid field-grid">${["default", "error", "warning", "success", "disabled", "readonly"].map((fieldState) => html`<div><p class="state-name">${title(fieldState)}</p>${input({ fieldState })}</div>`)}</div></section><section class="surface" dir="rtl" lang="ar"><h2>RTL / Long content</h2><div class="sample">${button("حفظ التغييرات وإرسال الطلب للمراجعة والمتابعة")}</div></section></div>`;
  const colors = foundationTokens(system.id).filter(token => token.kind === "color").filter(token => /(?:300|400|500|600|700|800)$/.test(token.name)).slice(0,6);
  return html`<header class="editorial-hero"><p class="eyebrow">${system.title} / A visual language</p><h1>${ar ? "لغة تصميم متكاملة." : "A system of possibilities."}</h1><p class="description">${system.description}</p></header>
    <div class="editorial-rule"><span>Foundations to interactions</span><span>${system.nativeComponents.length} components / English & Arabic</span></div>
    <div class="grid"><section class="surface"><h2>Considered actions</h2><div class="row">${button(ar ? "حفظ التغييرات" : s.label)}${button("Explore", {appearance:"outlined"})}</div><p role="status" class="status"></p></section><section class="surface"><h2>Everyday details</h2>${input()}</section></div>
    <section class="overview-palette"><div class="section-heading"><h2>A palette with character</h2><span class="specimen-number">01 / Color</span></div><div class="grid palette-grid">${colors.map(token=>html`<div><div class="swatch" style=${`background:var(${token.name},${token.value})`}></div><p class="token">${token.path.at(-1)}</p></div>`)}</div></section>
    <div class="row">${system.nativeComponents.map(name=>html`<span class="chip">${name}</span>`)}</div>`;
}
function snippet() {
  const s = current.settings;
  const escape = value => String(value).replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");
  if (s.component === "Icon") return `<${system.iconTag} name="${escape(s.iconName ?? s.leadingIcon)}" size="${s.iconSize ?? "lg"}" weight="${s.iconWeight}" aria-hidden="true"></${system.iconTag}>`;
  if (s.component === "Input") return `<${system.inputTag} label="${escape(s.fieldLabel)}"\n  size="${s.size}" padding="${s.padding}" state="${s.fieldState}"\n  placeholder="name@example.com"></${system.inputTag}>`;
  if (!["Button", "Input", "Icon"].includes(s.component)) return host.querySelector(".sample")?.innerHTML.replace(/<!--[\s\S]*?-->/g, "").trim() || "";
  const padding = ` padding="${s.padding}"`;
  return `<${system.buttonTag}\n  variant="${system.appearances[s.appearance]}"\n  size="${s.size}" density="${s.density}"${padding}${s.leading ? `\n  leading-icon="${escape(s.leadingIcon)}"` : ""}${s.trailing ? `\n  trailing-icon="${escape(s.trailingIcon)}"` : ""}${s.state !== "default" ? `\n  ${s.state}` : ""}\n>${escape(s.label)}</${system.buttonTag}>`;
}
async function update(message) {
  const paletteArgs = message.paletteArgs || {};
  const colorErrors = paletteControlErrors(foundationPalette(system.id, foundationValues(system.id)), paletteArgs);
  if (colorErrors.length) throw new TypeError(colorErrors.join(' '));
  current = { settings: nativePreviewSettings(message.settings), overrides: sanitizeOverrides(system.id, message.overrides, CSS.supports), paletteArgs, category: foundationPages.includes(message.category) ? message.category : "Colors", section: ["Overview", "Foundations", "Components", "Patterns", "Review"].includes(message.section) ? message.section : "Overview", variant: [...componentViews, "hierarchy"].includes(message.variant) ? message.variant : "" };
  const pair = applyTheme(current.settings, current.overrides);
  current.semantic = pair.semantic;
  render(scene(), host);
  async function settle(root) { for (const element of root.querySelectorAll("*")) { if (element.updateComplete) await element.updateComplete; if (element.shadowRoot) await settle(element.shadowRoot); } }
  await settle(host);
  for (const report of host.querySelectorAll("[data-a11y-report]")) {
    const field = report.parentElement.querySelector(system.inputTag)?.shadowRoot?.querySelector("input");
    if (!field) continue;
    const described = (field.getAttribute("aria-describedby") || "").split(/\s+/).filter(Boolean).map((id) => field.getRootNode().getElementById(id)?.textContent.trim()).filter(Boolean);
    const rows = [["Label", field.labels?.[0]?.textContent.trim() || "missing"], ["Described by", described.join(" / ") || "none"], ["aria-invalid", field.getAttribute("aria-invalid") || "false"], ["Input dir", getComputedStyle(field).direction]];
    render(rows.map(([term, value]) => html`<dt>${term}</dt><dd>${value}</dd>`), report);
  }
  ready = true;
  host.dataset.sequence = String(message.sequence);
  send("applied", { sequence: message.sequence, code: snippet(), contrast: Math.round(contrastRatio(pair.base, pair.foreground) * 100) / 100, nativeTag: system.buttonTag, height: Math.ceil(host.scrollHeight + 2) });
}
window.addEventListener("message", (event) => {
  if (event.origin !== location.origin || event.source !== parent || event.data?.system !== system.id) return;
  if (event.data.type === "ds-showcase:ping") { send("ready"); return; }
  if (event.data.type !== "ds-showcase:update") return;
  update(event.data).catch((error) => send("error", { message: error.message }));
});
new ResizeObserver(() => { if (ready) send("resize", { height: Math.ceil(host.scrollHeight + 2) }); }).observe(host);
send("ready");

}
if (typeof document !== "undefined") start().catch(error => {
  const message = `Preview could not load: ${error.message}`;
  document.querySelector("#preview").textContent = message;
  parent.postMessage({ type: "ds-showcase:error", system: getSystem(new URLSearchParams(location.search).get("system")).id, message }, location.origin);
});
