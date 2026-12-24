import React, { useMemo, useState } from "react";
import { validateBrandIcon, type BrandIconDefinition } from "@uxms/icon-engine";
import { generateColorRamp, isHexColor, RAMP_STEPS, type Actor } from "@uxms/token-registry";
import type { FontDefinition } from "@uxms/typography-engine";
import { contrastRatio, type ShapeRegistration } from "@uxms/validation-engine";
import type { StudioStateStore } from "./store.js";
import { NumericInput } from "./numeric-input.js";

/**
 * Administrator forms. Roles are a workflow guard for this local tool, not access control:
 * registrations are validated by the same engine whether they come from here or from code.
 */
/** Actor ids appear in the release audit history. */
export const actorFor = (role: Actor["role"]): Actor => ({ id: role === "admin" ? "administrator" : "designer", role });

export function AdminRoleSwitch({ actor, onChange }: { actor: Actor; onChange: (actor: Actor) => void }) {
  return (
    <div className="row">
      <label htmlFor="uxms-admin-role">Role</label>
      <div className="control">
        <select id="uxms-admin-role" value={actor.role} onChange={(e) => onChange(actorFor(e.target.value as Actor["role"]))}>
          <option value="designer">Designer (choose approved values)</option>
          <option value="admin">Administrator (register new values)</option>
        </select>
      </div>
    </div>
  );
}

function Field({ id, label, children }: { id: string; label: string; children: React.ReactNode }) {
  return (
    <div className="row">
      <label htmlFor={id}>{label}</label>
      <div className="control">{children}</div>
    </div>
  );
}

const slug = (label: string) => label.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 32);

export function PaletteForm({ store, actor }: { store: StudioStateStore; actor: Actor }) {
  const [label, setLabel] = useState("");
  const [base, setBase] = useState("#0e7490");
  const [neutral, setNeutral] = useState(false);
  const valid = isHexColor(base);
  const ramp = useMemo(() => (valid ? generateColorRamp(base) : undefined), [base, valid]);
  const onWhite = ramp ? contrastRatio("#ffffff", ramp["600"]) : undefined;
  const darkText = ramp ? contrastRatio(ramp["900"], ramp["50"]) : undefined;
  return (
    <form
      className="admin-form"
      aria-labelledby="uxms-admin-palette"
      onSubmit={(e) => {
        e.preventDefault();
        if (store.registerPalette({ id: slug(label), label, base, neutral }, actor)) setLabel("");
      }}
    >
      <h3 id="uxms-admin-palette">Register a colour palette</h3>
      <Field id="uxms-palette-label" label="Name">
        <input id="uxms-palette-label" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Lagoon" required />
      </Field>
      <Field id="uxms-palette-base" label="Base colour (600)">
        <input id="uxms-palette-base" value={base} onChange={(e) => setBase(e.target.value)} pattern="#[0-9a-fA-F]{6}" aria-describedby="uxms-palette-help" />
        <input type="color" aria-label="Pick base colour" value={valid ? base : "#000000"} onChange={(e) => setBase(e.target.value)} />
      </Field>
      <Field id="uxms-palette-neutral" label="Use as">
        <select id="uxms-palette-neutral" value={neutral ? "neutral" : "accent"} onChange={(e) => setNeutral(e.target.value === "neutral")}>
          <option value="accent">Accent palette</option>
          <option value="neutral">Neutral palette</option>
        </select>
      </Field>
      <p id="uxms-palette-help" className="muted">An 11-step ramp is generated in OKLab with the base at 600. Designers can then only pick the palette, never a raw value.</p>
      {ramp && (
        <>
          <ol className="ramp" aria-label="Generated ramp">
            {RAMP_STEPS.map((step) => (
              <li key={step}>
                <span className="swatch" style={{ background: ramp[step] }} aria-hidden="true" />
                {step} <code>{ramp[step]}</code>
              </li>
            ))}
          </ol>
          <p className={onWhite !== undefined && onWhite < 4.5 ? "warning" : "muted"}>
            White on 600: {onWhite?.toFixed(2)}:1 {onWhite !== undefined && onWhite < 4.5 ? "(below 4.5:1 — accent buttons will fail contrast)" : "(meets 4.5:1)"} · 900 on 50: {darkText?.toFixed(2)}:1
          </p>
        </>
      )}
      <button type="submit" disabled={actor.role !== "admin" || !valid || !label.trim()}>Register palette</button>
    </form>
  );
}

const SHAPE_EXAMPLES: Record<ShapeRegistration["kind"], string> = {
  radius: "6",
  corners: "2rem 0.5rem 2rem 0.5rem",
  clip: "polygon(0 0, 100% 0, 100% 70%, 85% 100%, 0 100%)",
};

export function ShapeForm({ store, actor }: { store: StudioStateStore; actor: Actor }) {
  const [label, setLabel] = useState("");
  const [kind, setKind] = useState<ShapeRegistration["kind"]>("corners");
  const [value, setValue] = useState(SHAPE_EXAMPLES.corners);
  const preview: React.CSSProperties = kind === "radius" ? { borderRadius: `${Number(value)}px` } : kind === "corners" ? { borderRadius: value } : { clipPath: value };
  const registration = (): ShapeRegistration =>
    kind === "radius" ? { id: slug(label), label, kind, px: Number(value) } : kind === "corners" ? { id: slug(label), label, kind, corners: value } : { id: slug(label), label, kind, clip: value };
  return (
    <form
      className="admin-form"
      aria-labelledby="uxms-admin-shape"
      onSubmit={(e) => {
        e.preventDefault();
        if (store.registerShape(registration(), actor)) setLabel("");
      }}
    >
      <h3 id="uxms-admin-shape">Register a shape</h3>
      <Field id="uxms-shape-label" label="Name">
        <input id="uxms-shape-label" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Ticket" required />
      </Field>
      <Field id="uxms-shape-kind" label="Geometry">
        <select
          id="uxms-shape-kind"
          value={kind}
          onChange={(e) => {
            const next = e.target.value as ShapeRegistration["kind"];
            setKind(next);
            setValue(SHAPE_EXAMPLES[next]);
          }}
        >
          <option value="radius">Single radius (px)</option>
          <option value="corners">Corner radii (border-radius shorthand)</option>
          <option value="clip">Clipped silhouette (clip-path)</option>
        </select>
      </Field>
      <Field id="uxms-shape-value" label="Value">
        <input id="uxms-shape-value" value={value} onChange={(e) => setValue(e.target.value)} />
      </Field>
      <div className="shape-preview" style={preview} aria-hidden="true" />
      <p className="muted">Clipped silhouettes crop shadows and outer borders and get an inset focus ring. Values are validated before they are added.</p>
      <button type="submit" disabled={actor.role !== "admin" || !label.trim() || !value.trim()}>Register shape</button>
    </form>
  );
}

export function FontForm({ store, actor }: { store: StudioStateStore; actor: Actor }) {
  const [label, setLabel] = useState("");
  const [family, setFamily] = useState("");
  const [category, setCategory] = useState<FontDefinition["category"]>("sans");
  const [latin, setLatin] = useState(true);
  const [arabic, setArabic] = useState(false);
  const [weights, setWeights] = useState("400, 700");
  const [fallback, setFallback] = useState("system-ui, sans-serif");
  const [sourceKind, setSourceKind] = useState<"system" | "self-hosted">("self-hosted");
  const [url, setUrl] = useState("");
  const [variable, setVariable] = useState(false);
  const [license, setLicense] = useState("OFL-1.1");
  const weightList = weights.split(/[\s,]+/).map(Number).filter((n) => Number.isInteger(n) && n >= 1 && n <= 1000);
  const build = (): FontDefinition => {
    const min = Math.min(...weightList);
    const max = Math.max(...weightList);
    return {
      id: slug(label),
      label: label.trim(),
      family: family.trim() || label.trim(),
      category,
      scripts: [...(latin ? ["latin" as const] : []), ...(arabic ? ["arabic" as const] : [])],
      weights: weightList,
      fallback: fallback.split(",").map((f) => f.trim()).filter(Boolean),
      source: sourceKind === "system" ? { kind: "system", note: "Registered system or locally installed font." } : { kind: "self-hosted", files: [{ weight: variable ? [min, max] : (weightList[0] ?? 400), style: "normal", url: url.trim() }] },
      license: { spdx: license.trim() },
    };
  };
  return (
    <form
      className="admin-form"
      aria-labelledby="uxms-admin-font"
      onSubmit={(e) => {
        e.preventDefault();
        if (store.registerFont(build(), actor)) setLabel("");
      }}
    >
      <h3 id="uxms-admin-font">Register a font</h3>
      <Field id="uxms-font-label" label="Name">
        <input id="uxms-font-label" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Brand Sans" required />
      </Field>
      <Field id="uxms-font-family" label="CSS family">
        <input id="uxms-font-family" value={family} onChange={(e) => setFamily(e.target.value)} placeholder="Defaults to the name" />
      </Field>
      <Field id="uxms-font-category" label="Category">
        <select id="uxms-font-category" value={category} onChange={(e) => setCategory(e.target.value as FontDefinition["category"])}>
          {(["sans", "serif", "rounded", "mono", "naskh", "kufi"] as const).map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </Field>
      <fieldset className="row">
        <legend className="label">Scripts</legend>
        <div className="control">
          <label><input type="checkbox" checked={latin} onChange={(e) => setLatin(e.target.checked)} /> Latin</label>
          <label><input type="checkbox" checked={arabic} onChange={(e) => setArabic(e.target.checked)} /> Arabic</label>
        </div>
      </fieldset>
      <Field id="uxms-font-weights" label="Weights">
        <input id="uxms-font-weights" value={weights} onChange={(e) => setWeights(e.target.value)} />
      </Field>
      <Field id="uxms-font-fallback" label="Fallback stack">
        <input id="uxms-font-fallback" value={fallback} onChange={(e) => setFallback(e.target.value)} />
      </Field>
      <Field id="uxms-font-source" label="Source">
        <select id="uxms-font-source" value={sourceKind} onChange={(e) => setSourceKind(e.target.value as "system" | "self-hosted")}>
          <option value="self-hosted">Self-hosted woff2</option>
          <option value="system">System / locally installed</option>
        </select>
      </Field>
      {sourceKind === "self-hosted" && (
        <>
          <Field id="uxms-font-url" label="File URL">
            <input id="uxms-font-url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://… or /fonts/…woff2" />
          </Field>
          <Field id="uxms-font-variable" label="Variable font">
            <input id="uxms-font-variable" type="checkbox" checked={variable} onChange={(e) => setVariable(e.target.checked)} />
          </Field>
        </>
      )}
      <Field id="uxms-font-license" label="Licence (SPDX)">
        <input id="uxms-font-license" value={license} onChange={(e) => setLicense(e.target.value)} />
      </Field>
      <button type="submit" disabled={actor.role !== "admin" || !label.trim() || weightList.length === 0 || (!latin && !arabic) || (sourceKind === "self-hosted" && !url.trim())}>Register font</button>
    </form>
  );
}

export function BrandIconForm({ store, actor }: { store: StudioStateStore; actor: Actor }) {
  const [name, setName] = useState("");
  const [label, setLabel] = useState("");
  const [size, setSize] = useState("24");
  const [body, setBody] = useState('<path fill="currentColor" d="M12 2 2 22h20z"/>');
  const [license, setLicense] = useState("Proprietary");
  const def: BrandIconDefinition = { alias: `brand.${slug(name)}`, label: label.trim() || name.trim(), body, width: Number(size), height: Number(size), license: license.trim() };
  const problems = name.trim() ? validateBrandIcon(def) : [];
  return (
    <form
      className="admin-form"
      aria-labelledby="uxms-admin-icon"
      onSubmit={(e) => {
        e.preventDefault();
        if (store.registerBrandIcon(def, actor)) setName("");
      }}
    >
      <h3 id="uxms-admin-icon">Register a brand icon</h3>
      <Field id="uxms-icon-name" label="Alias">
        <span className="muted">brand.</span>
        <input id="uxms-icon-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="leaf" required />
      </Field>
      <Field id="uxms-icon-label" label="Label">
        <input id="uxms-icon-label" value={label} onChange={(e) => setLabel(e.target.value)} />
      </Field>
      <Field id="uxms-icon-size" label="View box size">
        <NumericInput id="uxms-icon-size" aria-label="View box size" min={1} max={1024} value={size} onStep={next => setSize(String(next))} onChange={(e) => setSize(e.target.value)} />
      </Field>
      <div className="row">
        <label htmlFor="uxms-icon-body">SVG body</label>
        <textarea id="uxms-icon-body" rows={3} value={body} onChange={(e) => setBody(e.target.value)} aria-describedby="uxms-icon-problems" />
      </div>
      <Field id="uxms-icon-license" label="Licence">
        <input id="uxms-icon-license" value={license} onChange={(e) => setLicense(e.target.value)} />
      </Field>
      <div className="icon-preview" aria-hidden="true">
        {problems.length === 0 && (
          // Rendered only after the same sanitizer the registry uses accepts the markup.
          <svg viewBox={`0 0 ${def.width} ${def.height}`} width="32" height="32" dangerouslySetInnerHTML={{ __html: body }} />
        )}
      </div>
      <ul id="uxms-icon-problems" className="issues">
        {problems.map((p) => <li key={p} className="error">{p}</li>)}
      </ul>
      <button type="submit" disabled={actor.role !== "admin" || !name.trim() || problems.length > 0}>Register icon</button>
    </form>
  );
}

export function RegistrationList({ store, actor }: { store: StudioStateStore; actor: Actor }) {
  const registry = store.state.draft.registry;
  const rows: Array<{ kind: "choice" | "font" | "icon"; id: string; label: string; detail: string }> = [
    ...(registry?.choices ?? []).map((c) => ({ kind: "choice" as const, id: c.id, label: c.label, detail: c.category })),
    ...(registry?.fonts ?? []).map((f) => ({ kind: "font" as const, id: f.id, label: f.label, detail: `font · ${f.license.spdx}` })),
    ...(registry?.icons ?? []).map((i) => ({ kind: "icon" as const, id: i.alias, label: i.label, detail: `icon · ${i.license}` })),
  ];
  if (!rows.length) return <p className="muted">No registrations in this configuration. Built-in tokens, choices, fonts and icons cannot be removed.</p>;
  return (
    <table className="inspector">
      <caption>Registrations stored with this configuration (saved with revisions and included in JSON export)</caption>
      <thead>
        <tr><th scope="col">Id</th><th scope="col">Label</th><th scope="col">Type</th><th scope="col"><span className="sr-only">Actions</span></th></tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={`${row.kind}:${row.id}`}>
            <th scope="row"><code>{row.id}</code></th>
            <td>{row.label}</td>
            <td>{row.detail}</td>
            <td>
              <button type="button" disabled={actor.role !== "admin"} onClick={() => store.unregister(row.kind, row.id, actor)} aria-label={`Remove ${row.label}`}>
                Remove
              </button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
