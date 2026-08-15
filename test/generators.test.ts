import { test } from "node:test";
import assert from "node:assert/strict";
import { generateBash } from "../src/generate-bash.ts";
import { generateZsh } from "../src/generate-zsh.ts";
import { generatePwsh } from "../src/generate-pwsh.ts";
import { SPEC_VERSION } from "../src/constants.ts";

test("bash completion declares the pi function and completes subcommands", () => {
	const out = generateBash();
	assert.match(out, /_pi\(\)/);
	assert.match(out, /complete -o bashdefault -o default -F _pi pi/);
	assert.match(out, /--mode/);
	assert.match(out, /install remove uninstall update list config auth/);
	assert.match(out, new RegExp(SPEC_VERSION));
});

test("zsh completion uses 1-based words indexing and nested subcommand dispatch", () => {
	const out = generateZsh();
	assert.match(out, /#compdef pi/);
	assert.match(out, /_pi\(\)/);
	assert.match(out, /case \$words\[2\] in/); // words[1] is the executable
	assert.match(out, /case \$words\[3\] in/); // nested auth command
	assert.doesNotMatch(out, /case \$words\[1\] in/);
	assert.match(out, /_pi_arguments_after 1/); // strip top-level subcommand before _arguments
	assert.match(out, /_pi_arguments_after 2/); // strip auth + nested command
	assert.match(out, /print-api-key/);
	assert.match(out, /--min-expiry/);
});

test("pwsh completion registers an argument completer", () => {
	const out = generatePwsh();
	assert.match(out, /Register-ArgumentCompleter -Native -CommandName pi/);
	assert.match(out, /--mode/);
	assert.match(out, /print-api-key/);
});

test("all generators emit enum values and the version marker", () => {
	for (const out of [generateBash(), generateZsh(), generatePwsh()]) {
		assert.match(out, /off/);
		assert.match(out, /xhigh/);
		assert.match(out, /PI_COMPLETION_VERSION/);
		assert.match(out, new RegExp(SPEC_VERSION.replace(/\./g, "\\.")));
	}
});
