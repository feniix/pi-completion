/** Compare the selected spec with the built-in help of the pinned (or supplied) Pi CLI. */
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { specVersionFor } from "../src/constants.ts";
import { isSemver } from "../src/semver.ts";
import { specFor } from "../src/spec.ts";
import { allFlagWords } from "../src/spec-util.ts";

function resolvePiCli() {
	try {
		const entry = import.meta.resolve("@earendil-works/pi-coding-agent");
		const root = dirname(dirname(fileURLToPath(entry)));
		const manifest = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
		return join(root, manifest.bin.pi);
	} catch {
		return "pi";
	}
}

const cli = process.argv[2] ?? resolvePiCli();
const errors = [];

function runPi(args, env) {
	const js = cli.endsWith(".js");
	return execFileSync(js ? process.execPath : cli, js ? [cli, ...args] : args, {
		encoding: "utf8",
		stdio: ["ignore", "pipe", "pipe"],
		env,
	});
}

const flagPattern = /(?<![a-z0-9-])--?[a-z][a-z0-9-]*/g;
const optionEntries = /^\s{2}(--?[a-z][a-z0-9-]*(?:,\s+--?[a-z][a-z0-9-]*)?)(?=\s|$)/gm;

function flagsOnOptionLines(help) {
	return [...help.matchAll(optionEntries)].flatMap((entry) => entry[1].match(flagPattern) ?? []);
}

function block(help, heading) {
	return help.split(`\n${heading}:\n`)[1]?.split("\n\n")[0] ?? "";
}

function compare(label, actual, expected) {
	const known = new Set(expected);
	const observed = new Set(actual);
	for (const word of observed) {
		if (!known.has(word)) errors.push(`${label} advertises ${word}, missing from spec`);
	}
	for (const word of known) {
		if (!observed.has(word)) errors.push(`${label} no longer advertises ${word}`);
	}
}

function flagsFor(sub) {
	// Pi accepts help on all subcommands but does not list it in their help text.
	return allFlagWords(sub.flags ?? []).map((flag) => flag.word).filter((word) => word !== "-h" && word !== "--help");
}

function checkNested(parent, help) {
	// Both `auth` and `mcp` print group help even when invoked with a leaf.
	// The usage lines name the leaves and their flags; MCP `add` also has
	// options listed separately under "Options for add".
	const usage = new Map();
	for (const line of help.split("\n")) {
		const match = new RegExp(`^  pi ${parent.name} ([a-z][a-z0-9-]*)(.*)$`).exec(line);
		if (!match) continue;
		const set = usage.get(match[1]) ?? new Set();
		for (const flag of match[2].match(flagPattern) ?? []) set.add(flag);
		usage.set(match[1], set);
	}

	for (const match of help.matchAll(/^Options for ([^:\n]+):\n((?: {2}[^\n]+\n)+)/gm)) {
		for (const name of match[1].match(/[a-z][a-z0-9-]*/g) ?? []) {
			const flags = usage.get(name);
			if (flags) for (const flag of flagsOnOptionLines(match[2])) flags.add(flag);
		}
	}

	compare(`pi ${parent.name} commands`, usage.keys(), parent.subcommands.map((sub) => sub.name));
	for (const child of parent.subcommands) {
		compare(`pi ${parent.name} ${child.name}`, usage.get(child.name) ?? [], flagsFor(child));
	}
	compare(`pi ${parent.name} options`, [...flagsOnOptionLines(help), ...[...usage.values()].flatMap((flags) => [...flags])],
		parent.subcommands.flatMap(flagsFor));
}

function check(env) {
	let piVersion;
	try {
		piVersion = runPi(["--version"], env).trim();
	} catch (error) {
		if (error.code === "ENOENT" && cli === "pi" && process.env.STRICT_DRIFT !== "1") {
			console.log("`pi` not found; skipping drift check.");
			return;
		}
		throw error;
	}
	const version = isSemver(piVersion) && specVersionFor(piVersion);
	if (!version) throw new Error(`No completion spec for Pi version ${piVersion}`);
	const { flags, subcommands } = specFor(version);

	const help = runPi(["--no-extensions", "--no-approve", "--help"], env);
	const options = block(help, "Options");
	compare("pi --help options", flagsOnOptionLines(options), allFlagWords(flags).map((flag) => flag.word));
	compare("pi --help commands",
		[...block(help, "Commands").matchAll(/^  pi ([a-z][a-z0-9-]*)\b/gm)].map((match) => match[1]),
		subcommands.flatMap((sub) => [sub.name, ...(sub.aliases ?? [])]));

	const exportFlag = flags.find((flag) => flag.long === "export");
	const advertisesOutput = /^  --export <file> \[output\]/m.test(options);
	if (advertisesOutput !== Boolean(exportFlag?.value.optionalOutput)) {
		errors.push("pi --help and spec disagree about the optional --export output path");
	}
	for (const sub of subcommands) {
		const subHelp = runPi([sub.name, "--help"], env);
		if (sub.subcommands) checkNested(sub, subHelp);
		else compare(`pi ${sub.name} --help`, flagsOnOptionLines(subHelp), flagsFor(sub));
	}

	if (errors.length > 0) {
		console.error(`Drift detected between Pi ${piVersion} and spec ${version}:\n  - ${errors.join("\n  - ")}`);
		console.error("Update src/spec.ts and the spec versions in src/constants.ts, then run `pnpm run build`.");
		process.exitCode = 1;
	} else {
		console.log(`No drift detected. Spec ${version} matches Pi ${piVersion}.`);
	}
}

const agentDir = mkdtempSync(join(tmpdir(), "pi-completion-drift-"));
try {
	check({ ...process.env, PI_CODING_AGENT_DIR: agentDir, PI_OFFLINE: "1" });
} finally {
	rmSync(agentDir, { force: true, recursive: true });
}
