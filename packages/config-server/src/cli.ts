#!/usr/bin/env node
import { createServer } from "node:http";
import { resolve } from "node:path";
import { parseArgs } from "node:util";
import { DEFAULT_ORIGINS, createConfigHandler } from "./index.js";

const { values } = parseArgs({
  options: {
    port: { type: "string", default: "6010" },
    host: { type: "string", default: "127.0.0.1" },
    data: { type: "string", default: "configurations" },
    git: { type: "boolean", default: false },
    "git-cwd": { type: "string" },
    origin: { type: "string", multiple: true },
  },
});

const dataDir = resolve(values.data ?? "configurations");
const handler = createConfigHandler({
  dataDir,
  git: values.git ?? false,
  gitCwd: resolve(values["git-cwd"] ?? process.cwd()),
  allowedOrigins: values.origin?.length ? values.origin : DEFAULT_ORIGINS,
});

const server = createServer((req, res) => void handler(req, res));
server.listen(Number(values.port), values.host, () => {
  console.log(`UX/UI Master Studio configuration server on http://${values.host}:${values.port}`);
  console.log(`Data: ${dataDir}${values.git ? " (Git commits enabled)" : ""}`);
});
