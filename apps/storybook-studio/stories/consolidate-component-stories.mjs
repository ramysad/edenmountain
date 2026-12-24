import fs from "node:fs";
import path from "node:path";
import ts from "typescript";
import { fileURLToPath } from "node:url";

/**
 * Run from any directory: node <path>/consolidate-component-stories.mjs [--dry-run].
 * Only reference components are candidates; foundations, pattern guides, pages and native
 * catalogs are intentionally excluded. Fixture declarations stay local and keep their original
 * args/render/play. The public Playground owns dispatch; meta.render is never a dispatcher.
 * Already-consolidated files are left intact. Existing migration records are retained, and
 * scenario values use URL-safe keys (Controls display the original fixture labels).
 */
const root = path.dirname(fileURLToPath(import.meta.url));
const dryRun = process.argv.includes("--dry-run");
const migrationPath = path.join(root, "story-id-migrations.json");
const migrations = fs.existsSync(migrationPath) ? JSON.parse(fs.readFileSync(migrationPath, "utf8")) : {};
const roots = ["Button", "Input", "Card", "Checkbox", "Select", "Tabs", "Calendar", "DataTable", "Dialog"];
const files = [
  ...roots.map((name) => `${name}.stories.tsx`),
  ...["2-primitives", "3-composites", "4-complex", "6-templates"].flatMap((dir) =>
    fs.readdirSync(path.join(root, dir)).filter((name) => name.endsWith(".stories.tsx")).map((name) => `${dir}/${name}`)),
];
const unwrap = (node) => {
  while (node && (ts.isParenthesizedExpression(node) || ts.isAsExpression(node) || ts.isSatisfiesExpression(node))) node = node.expression;
  return node;
};
const prop = (node, name) => node?.properties?.find((p) => p.name?.text === name)?.initializer;
const words = (name) => name.replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2").replace(/([a-z\d])([A-Z])/g, "$1 $2").replace(/[_-]+/g, " ");
const slug = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
// URL args reject punctuation even when percent-encoded; keep readable labels in Controls only.
for (const migration of Object.values(migrations)) migration.scenario = slug(migration.scenario);
const editsToText = (text, edits) => edits.sort((a, b) => b.start - a.start).reduce((out, e) => out.slice(0, e.start) + e.text + out.slice(e.end), text);
let changed = 0;

for (const file of files) {
  const filename = path.join(root, file);
  const text = fs.readFileSync(filename, "utf8");
  const source = ts.createSourceFile(filename, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const declarations = source.statements.filter(ts.isVariableStatement).flatMap((statement) =>
    statement.declarationList.declarations.map((declaration) => ({ statement, declaration })));
  const metaEntry = declarations.find(({ declaration }) => declaration.name.text === "meta");
  if (!metaEntry) continue;
  const meta = unwrap(metaEntry.declaration.initializer);
  if (text.includes("// Studio catalog: fixtures are selected through Playground Controls.")) {
    if (!prop(meta, "includeStories")) {
      const output = editsToText(text, [{ start: meta.getStart(source) + 1, end: meta.getStart(source) + 1, text: '\n  includeStories: ["Playground"],' }]);
      if (!dryRun) fs.writeFileSync(filename, output);
      changed++;
    }
    continue;
  }
  const converted = text.includes("const __studioStoryPresets = {");
  const stories = declarations.filter(({ statement, declaration }) =>
    converted ? declaration.name.text?.startsWith("__studioPreset_") :
      statement.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword) && ts.isObjectLiteralExpression(unwrap(declaration.initializer)));
  if (stories.length < 2) continue;
  const edits = [];
  const labels = new Set();
  const presets = stories.map(({ statement, declaration }) => {
    const name = declaration.name.text.replace(/^__studioPreset_/, "");
    const explicit = unwrap(prop(unwrap(declaration.initializer), "name"));
    let label = explicit && ts.isStringLiteral(explicit) ? explicit.text : words(name);
    if (labels.has(label)) label = `${label} (${name})`;
    labels.add(label);
    if (!converted) {
      const modifier = statement.modifiers.find((m) => m.kind === ts.SyntaxKind.ExportKeyword);
      edits.push({ start: modifier.getStart(source), end: modifier.end, text: "" });
      edits.push({ start: declaration.name.getStart(source), end: declaration.name.end, text: `__studioPreset_${name}` });
    }
    return { name, label };
  });
  if (!presets.some(({ name }) => name === "Playground")) continue;
  const title = prop(meta, "id") ?? prop(meta, "title");
  if (!title || !ts.isStringLiteral(title)) throw new Error(`Static title required: ${file}`);
  const baseId = slug(title.text);
  for (const { name, label } of presets) {
    const old = `${baseId}--${slug(words(name))}`;
    if (name !== "Playground") migrations[old] = { storyId: `${baseId}--playground`, scenario: slug(label) };
  }

  if (converted) {
    // Remove only the previous converter's additions, never the source fixture bodies.
    const metaProperties = meta.properties.filter((p) => !["render", "includeStories"].includes(p.name?.text)).map((p) => {
      if (p.name?.text === "args") {
        const args = unwrap(p.initializer);
        const retained = args.properties.filter((item) => item.name?.text !== "scenario");
        return `args: { ${retained.map((item) => item.getText(source)).join(", ")} }`;
      }
      if (p.name?.text === "argTypes") {
        const argTypes = unwrap(p.initializer);
        return `argTypes: { ${argTypes.properties.filter((item) => item.name?.text !== "scenario").map((item) => item.getText(source)).join(", ")} }`;
      }
      return p.getText(source);
    });
    edits.push({ start: meta.getStart(source), end: meta.end, text: `{\n  includeStories: ["Playground"],\n  ${metaProperties.join(",\n  ")}\n}` });
    for (const { statement, declaration } of declarations) {
      if (["__studioStoryPresets", "Playground"].includes(declaration.name.text)) {
        edits.push({ start: statement.getFullStart(), end: statement.end, text: "" });
      } else if (!prop(meta, "includeStories")) {
        edits.push({ start: meta.getStart(source) + 1, end: meta.getStart(source) + 1, text: '\n  includeStories: ["Playground"],' });
      }
    }
    // The old generated helper imports carried contravariant casts and are no longer used.
    for (const statement of source.statements.filter(ts.isImportDeclaration)) {
      const bindings = statement.importClause?.namedBindings;
      if (!bindings || !ts.isNamedImports(bindings)) continue;
      const kept = bindings.elements.filter((e) => !["renderStoryPreset", "playStoryPreset"].includes(e.name.text));
      if (kept.length !== bindings.elements.length) {
        edits.push(kept.length
          ? { start: bindings.getStart(source), end: bindings.end, text: `{ ${kept.map((e) => e.getText(source)).join(", ")} }` }
          : { start: statement.getFullStart(), end: statement.end, text: "" });
      }
    }
  }
  const helper = path.relative(path.dirname(filename), path.join(root, "preset-playground.js")).split(path.sep).join("/");
  const importPath = helper.startsWith(".") ? helper : `./${helper}`;
  let output = `import { presetPlayground } from ${JSON.stringify(importPath)};\n${editsToText(text, edits)}`;
  output += `\n\n// Studio catalog: fixtures are selected through Playground Controls.\nconst __studioStoryPresets = {\n${presets.map(({ name, label }) => `  ${JSON.stringify(label)}: __studioPreset_${name},`).join("\n")}\n};\n\nexport const Playground = presetPlayground<Parameters<NonNullable<Story["render"]>>[0]>(\n  meta,\n  __studioStoryPresets,\n  ${JSON.stringify(presets.find(({ name }) => name === "Playground").label)},\n);\n`;
  const parsed = ts.createSourceFile(filename, output, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  if (parsed.parseDiagnostics.length) throw new Error(`Generated syntax error: ${file}`);
  if (!dryRun) fs.writeFileSync(filename, output);
  changed++;
}

if (!dryRun) fs.writeFileSync(migrationPath, `${JSON.stringify(migrations, null, 2)}\n`);
console.log(`Consolidated ${changed} component catalogs${dryRun ? " (dry run)" : ""}.`);
