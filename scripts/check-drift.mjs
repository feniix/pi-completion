/**
 * Drift guard for CI.
 *
 * Compares the flags declared in src/spec.ts against the flags advertised by
 * `pi --help` (and `pi <subcommand> --help`). Exits non-zero when pi's CLI
 * surface has drifted from the spec, forcing a spec bump + regeneration.
 *
 * The `pi` executable must be on PATH in the CI environment. If it is not
 * present, the script skips (exit 0) unless STRICT_DRIFT=1 is set.
 */

import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { SPEC_VERSION } from "../src/constants.ts";
import { SUBCOMMANDS, TOP_LEVEL_FLAGS } from "../src/spec.ts";

/**
 * Resolve the pi CLI from the pinned dev dependency (not whatever is on PATH).
 * Falls back to a bare `pi` if the dependency is not installed.
 */
function resolvePiCli() {
	try {
		// The main entry points at dist/index.js; the package root is two levels up.
		const entry = import.meta.resolve("@earendil-works/pi-coding-agent");
		const pkgRoot = dirname(dirname(fileURLToPath(entry)));
		const pkgJson = JSON.parse(readFileSync(join(pkgRoot, "package.json"), "utf8"));
		const binRel = pkgJson.bin?.pi ?? "dist/cli.js";
		return join(pkgRoot, binRel);
	} catch {
		return "pi";
	}
}

function runPi(args) {
	const cli = resolvePiCli();
	if (cli === "pi") {
		return execFileSync("pi", args, { encoding: "utf-8", stdio: ["ignore", "pipe", "pipe"] });
	}
	return execFileSync(process.execPath, [cli, ...args], {
		encoding: "utf-8",
		stdio: ["ignore", "pipe", "pipe"],
	});
}

function piHelp(args) {
	try {
		return runPi(args);
	} catch (error) {
		return "";
	}
}

function piAvailable() {
	try {
		runPi(["--version"]);
		return true;
	} catch {
		return false;
	}
}

/** Extract --long flags that begin an indented line (real option entries),
 *  excluding prose mentions and mid-line example paths. */
function extractOptionFlags(text) {
	const flags = new Set();
	for (const line of text.split("\n")) {
		const match = /^\s+(--[a-z][a-z0-9-]*)/.exec(line);
		if (match) flags.add(match[1].slice(2));
	}
	return flags;
}

/** Extract every --long token from text (for usage lines embedding nested flags). */
function extractAllLongFlags(text) {
	const flags = new Set();
	for (const match of text.matchAll(/--[a-z][a-z0-9-]*/g)) {
		flags.add(match[0].slice(2));
	}
	return flags;
}

const errors = [];
const warnings = [];

if (!piAvailable()) {
	if (process.env.STRICT_DRIFT === "1") {
		console.error("STRICT_DRIFT=1 but `pi` is not on PATH; cannot run drift check.");
		process.exit(1);
	}
	console.log("`pi` not on PATH; skipping drift check.");
	process.exit(0);
}

const runningPiVersion = piHelp(["--version"]).trim();
if (runningPiVersion && runningPiVersion !== SPEC_VERSION) {
	warnings.push(
		`spec targets ${SPEC_VERSION} but running pi is ${runningPiVersion}. ` +
			`If pi's CLI surface changed, bump SPEC_VERSION and regenerate.`,
	);
}

// Top-level flags.
const topHelp = piHelp(["--help"]);
const helpFlags = extractOptionFlags(topHelp);
const specFlags = new Set(TOP_LEVEL_FLAGS.map((f) => f.long).filter((x) => Boolean(x)));

for (const flag of helpFlags) {
	if (!specFlags.has(flag)) {
		errors.push(`pi --help advertises flag --${flag} which is missing from spec.ts`);
	}
}
for (const flag of specFlags) {
	if (!helpFlags.has(flag)) {
		// Some spec flags may be aliases or hidden; flag as warning, not error.
		warnings.push(`spec.ts has flag --${flag} which \`pi --help\` no longer advertises`);
	}
}

// Subcommands.
for (const sub of SUBCOMMANDS) {
	const help = piHelp([sub.name, "--help"]);
	if (!help) {
		warnings.push(`pi ${sub.name} --help produced no output`);
		continue;
	}
	const subSpecFlags = new Set((sub.flags ?? []).map((f) => f.long).filter((x) => Boolean(x)));

	let subHelpFlags;
	if (sub.subcommands && sub.subcommands.length > 0) {
		// Parent subcommands (e.g. auth) embed nested flags in usage lines.
		subHelpFlags = extractAllLongFlags(help);
		// Union of all nested subcommand flags.
		for (const nested of sub.subcommands) {
			for (const f of nested.flags ?? []) {
				if (f.long) subSpecFlags.add(f.long);
			}
		}
	} else {
		subHelpFlags = extractOptionFlags(help);
	}

	for (const flag of subHelpFlags) {
		if (!subSpecFlags.has(flag)) {
			errors.push(`pi ${sub.name} --help advertises flag --${flag} which is missing from spec.ts`);
		}
	}
}

for (const message of warnings) {
	console.warn(`warning: ${message}`);
}

if (errors.length > 0) {
	console.error(`\nDrift detected between pi CLI and spec.ts (${errors.length} error(s)):`);
	for (const message of errors) {
		console.error(`  - ${message}`);
	}
	console.error(`\nUpdate src/spec.ts, bump SPEC_VERSION in src/constants.ts, then run \`npm run generate\`.`);
	process.exit(1);
}

console.log(`No drift detected. Spec (${SPEC_VERSION}) matches pi (${runningPiVersion}).`);
