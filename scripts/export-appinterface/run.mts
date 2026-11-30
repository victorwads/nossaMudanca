import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const source = new URL("../../../appinterface/", import.meta.url);
const bundle = mkdtempSync(join(tmpdir(), "export-appinterface-"));
const target = join(bundle, "export.mjs");
try {
  execFileSync(
    fileURLToPath(new URL("node_modules/.bin/esbuild", source)),
    [
      fileURLToPath(new URL("export.ts", import.meta.url)),
      "--bundle",
      "--platform=node",
      "--format=esm",
      "--log-level=warning",
      `--outfile=${target}`,
    ],
    { stdio: "inherit" },
  );
  execFileSync(
    process.execPath,
    [
      target,
      fileURLToPath(new URL("../../../exports-appinterface/", import.meta.url)),
      fileURLToPath(source),
      ...process.argv.slice(2),
    ],
    { stdio: "inherit" },
  );
} catch (error) {
  console.error(
    "Não foi possível exportar. Confira as dependências locais do appinterface (incluindo esbuild).",
    error,
  );
  process.exitCode = 1;
} finally {
  rmSync(bundle, { recursive: true, force: true });
}
