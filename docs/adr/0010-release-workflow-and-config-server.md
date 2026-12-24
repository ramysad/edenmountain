# ADR 0010 — Release workflow and Git-backed configuration server

## Status

Accepted.

## Context

Configurations were saved as browser-only revisions and exported by hand. Teams need an approval step before a configuration reaches products, a stable published output, a way back to an earlier release and an auditable record — without introducing a database or hosted service.

## Decision

- A pure release engine in `configuration-compiler` moves saved, valid revisions through `submitted → approved → published` (or `rejected`, with a required reason). Approving, rejecting, publishing and rolling back require the administrator role. Rollback makes any earlier published release live again; every step is appended to an audit history.
- Each release records an impact report against the release that was live when it was submitted: changed authored settings, resolved tokens that differ in any theme × mode, and affected components (via component tokens, component-layer properties, recipes and inheritable global properties).
- Publishing produces deterministic artifacts: `tokens.css`, `configuration.json`, `tokens.json` (resolved values per theme and mode) and `manifest.json`.
- Storage is pluggable. `@uxms/config-server` (`npm run config-server`) is a dependency-free Node server bound to 127.0.0.1:6010 that writes `configurations/<system>/configuration.json`, `releases.json`, `releases/<id>/*` and a stable `published/*` copy, and commits each write with Git limited to the data directory. It accepts only allow-listed origins, validated ids and artifact names, and bodies up to 5 MB. The Studio uses it when its health check answers and otherwise keeps release history in browser storage.

## Consequences

Roles are a workflow guard in this local tool, not authentication; a shared deployment needs real identity and authorisation in front of the server. Concurrent editors are not merged: the last write wins.
