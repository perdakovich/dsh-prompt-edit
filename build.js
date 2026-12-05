#!/usr/bin/env node
/**
 * Zero-dependency deterministic builder for dsh-prompt-edit.
 * Uses Node's built-in `module.stripTypeScriptTypes` + `vm.Script` + `node --check`
 * so `lib/` stays readable, reproducible, and verifiable without native bundler deps.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const ROOT = dirname(fileURLToPath(import.meta.url));
const LIB = join(ROOT, "lib");
const CHECK_ONLY = process.argv.includes("--check");
const MAX_CLIENT_BYTES = 45_056;

function cleanFormattedJs(code) {
  return (
    code
      .split("\n")
      .map((line) => line.trimEnd())
      .join("\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim() + "\n"
  );
}

function compileHostModule(relPath) {
  const raw = readFileSync(join(ROOT, relPath), "utf8");
  const stripped = stripTypeScriptTypes(raw, { mode: "strip" });
  const rewritten = stripped.replace(
    /(from\s+["'])(\.\.?\/[^"']+)\.ts(["'])/g,
    "$1$2.js$3",
  );
  return (
    "// Generated from " +
    relPath +
    " by build.js — do not edit directly.\n" +
    cleanFormattedJs(rewritten)
  );
}

function stripClientModule(relPath) {
  const raw = readFileSync(join(ROOT, relPath), "utf8");
  const stripped = stripTypeScriptTypes(raw, { mode: "strip" });
  const withoutRelativeImports = stripped.replace(
    /^\s*import\s+[\s\S]*?\s+from\s+["']\.\.?\/[^"']+["'];?\s*$/gm,
    "",
  );
  const withoutExports = withoutRelativeImports.replace(
    /^(\s*)export\s+(?=(?:async\s+)?function\b|const\b|let\b|var\b|class\b)/gm,
    "$1",
  );
  return cleanFormattedJs(withoutExports).trim();
}

function buildClientBundle() {
  const parts = [
    "src/wire.ts",
    "src/client/ime.ts",
    "src/client/locales.ts",
    "src/client/styles.ts",
    "src/client/index.ts",
  ].map((relPath) => `  // --- ${relPath} ---\n` + indentBlock(stripClientModule(relPath), 2));

  const bundle = [
    "// Generated from src/ by build.js — do not edit directly.",
    'window.__ModuleLoader__.load({',
    '  id: "dsh-prompt-edit",',
    "  factory: (require) => {",
    "    const module = { exports: {} };",
    "    const exports = module.exports;",
    "",
    parts.join("\n\n"),
    "",
    "    exports.apply = apply;",
    "    exports.inject = inject;",
    "    exports.TYPERT_REMOTE = TYPERT_REMOTE;",
    "    exports.PromptEditUserNode = PromptEditUserNode;",
    "    exports.createClientPlatformAdapter = createClientPlatformAdapter;",
    "    exports.parseContentParts = parseContentParts;",
    "    exports.ImeLatchGuard = ImeLatchGuard;",
    "    return module.exports;",
    "  },",
    "});",
    "",
  ].join("\n");

  if (/^\s*(?:import|export)\b/m.test(bundle)) {
    throw new Error("Client bundle contains raw top-level ESM import/export statements");
  }

  // Parse-check inside isolated VM script
  new vm.Script(bundle, { filename: "lib/client.js" });

  const bytes = Buffer.byteLength(bundle, "utf8");
  if (bytes >= MAX_CLIENT_BYTES) {
    throw new Error(`Generated client bundle is ${bytes} bytes; limit is ${MAX_CLIENT_BYTES - 1}`);
  }

  return { bundle, bytes };
}

function indentBlock(text, spaces) {
  const pad = " ".repeat(spaces);
  return text
    .split("\n")
    .map((line) => (line.length > 0 ? pad + line : ""))
    .join("\n");
}

function assertCurrent(outPath, expected) {
  if (!existsSync(outPath)) {
    throw new Error(`Missing generated file: ${outPath}. Run npm run build.`);
  }
  const actual = readFileSync(outPath, "utf8");
  if (actual !== expected) {
    throw new Error(`Generated file is out of date: ${outPath}. Run npm run build.`);
  }
}

const outputs = new Map([
  [join(LIB, "wire.js"), compileHostModule("src/wire.ts")],
  [join(LIB, "contract.js"), compileHostModule("src/contract.ts")],
  [join(LIB, "typert.host.js"), compileHostModule("src/typert.host.ts")],
  [join(LIB, "index.js"), compileHostModule("src/index.ts")],
]);
const { bundle: clientCode, bytes: clientBytes } = buildClientBundle();
outputs.set(join(LIB, "client.js"), clientCode);

if (CHECK_ONLY) {
  for (const [outPath, content] of outputs) {
    assertCurrent(outPath, content);
  }
} else {
  mkdirSync(LIB, { recursive: true });
  for (const [outPath, content] of outputs) {
    writeFileSync(outPath, content, "utf8");
  }
}

for (const outPath of outputs.keys()) {
  execFileSync(process.execPath, ["--check", outPath], { stdio: "pipe" });
}

console.log(
  `${CHECK_ONLY ? "Verified" : "Built"} dsh-prompt-edit bundles (client ${clientBytes} bytes)`,
);
