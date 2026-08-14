/**
 * Build-time generator: emits the bash/zsh/pwsh completion scripts from spec.ts
 * into dist/completions/. Run with `npm run generate`.
 *
 * Node 22.6+ strip-only TypeScript loader runs the .ts generators directly,
 * so this script has no build dependency.
 */

import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { SPEC_VERSION } from "../src/constants.ts";
import { generateBash } from "../src/generate-bash.ts";
import { generatePwsh } from "../src/generate-pwsh.ts";
import { generateZsh } from "../src/generate-zsh.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, "dist", "completions");

const artifacts = {
	"_pi": generateZsh(),
	"pi.bash": generateBash(),
	"pi.ps1": generatePwsh(),
};

await mkdir(outDir, { recursive: true });
for (const [name, content] of Object.entries(artifacts)) {
	await writeFile(join(outDir, name), content);
	console.log(`wrote dist/completions/${name} (${content.length} bytes)`);
}

console.log(`\nGenerated completion scripts for spec version ${SPEC_VERSION}.`);
