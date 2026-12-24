import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { cachedBuild } from "../scripts/prepare-packages.mjs";

test("preparation skips unchanged work and rebuilds changed inputs or outputs", (context) => {
  const folder = mkdtempSync(join(tmpdir(), "ds-prepare-"));
  context.after(() => rmSync(folder, { recursive: true, force: true }));
  const source = join(folder, "source.txt");
  const output = join(folder, "output.txt");
  let runs = 0;
  writeFileSync(source, "first");
  const options = {
    cacheFile: join(folder, "cache.json"), paths: [source], outputs: [output],
    run() { runs += 1; writeFileSync(output, readFileSync(source)); },
  };
  assert.equal(cachedBuild(options), true);
  assert.equal(cachedBuild(options), false);
  writeFileSync(source, "other");
  assert.equal(cachedBuild(options), true);
  writeFileSync(output, "edited");
  assert.equal(cachedBuild(options), true);
  rmSync(output);
  assert.equal(cachedBuild(options), true);
  writeFileSync(options.cacheFile, "broken JSON");
  assert.equal(cachedBuild(options), true);
  assert.equal(cachedBuild({ ...options, key: "retained-only" }), true);
  assert.equal(cachedBuild({ ...options, key: "retained-only" }), false);
  assert.equal(runs, 6);
});

test("failed preparation never records a successful cache entry", (context) => {
  const folder = mkdtempSync(join(tmpdir(), "ds-prepare-"));
  context.after(() => rmSync(folder, { recursive: true, force: true }));
  const output = join(folder, "output.txt");
  const options = {
    cacheFile: join(folder, "cache.json"), paths: [], outputs: [output],
    run() { throw new Error("generation failed"); },
  };
  assert.throws(() => cachedBuild(options), /generation failed/);
  assert.throws(() => cachedBuild({ ...options, run() {} }), /required outputs/);
  assert.equal(cachedBuild({ ...options, run() { writeFileSync(output, "ready"); } }), true);
});