/**
 * Build-time generator: emits the bash/zsh/pwsh completion scripts from spec.ts
 * into dist/completions/. Run with `pnpm run generate`.
 *
 * Node 22.6+ strip-only TypeScript loader runs the .ts generators directly,
 * so this script has no build dependency.
 */

import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { SPEC_VERSION, SPEC_VERSIONS } from "../src/constants.ts";
import { generateBash } from "../src/generate-bash.ts";
import { generatePwsh } from "../src/generate-pwsh.ts";
import { generateZsh } from "../src/generate-zsh.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, "dist", "completions");

const generators = {
	"_pi": generateZsh,
	"pi.bash": generateBash,
	"pi.ps1": generatePwsh,
};

for (const version of SPEC_VERSIONS) {
	const dir = version === SPEC_VERSION ? outDir : join(outDir, version);
	await mkdir(dir, { recursive: true });
	for (const [name, generate] of Object.entries(generators)) {
		await writeFile(join(dir, name), generate(version));
	}
	console.log(`Generated bash, zsh, and pwsh completions for Pi spec ${version}.`);
}
