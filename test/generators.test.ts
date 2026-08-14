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

test("zsh completion declares compdef and completes subcommands", () => {
	const out = generateZsh();
	assert.match(out, /#compdef pi/);
	assert.match(out, /_pi\(\)/);
	assert.match(out, /'install'/);
	assert.match(out, /_describe -t commands/);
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
