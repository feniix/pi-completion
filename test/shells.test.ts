import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";

function available(shell: string): boolean {
	return spawnSync(shell, ["--version"]).status === 0;
}

function run(shell: string, args: string[]): string[] {
	const { status, stdout, stderr } = spawnSync(shell, args, { encoding: "utf8" });
	assert.equal(status, 0, stderr);
	return stdout.trim().split(/\r?\n/).filter(Boolean);
}

test("bash completes MCP values and stops offering Pi flags after --", { skip: !available("bash") }, () => {
	const complete = (words: string[]) => run("bash", ["-c", `
		source dist/completions/pi.bash
		COMP_WORDS=(pi "$@")
		COMP_CWORD=$#
		_pi
		printf '%s\\n' "\${COMPREPLY[@]}"
	`, "bash", ...words]);
	assert.deepEqual(complete(["mcp", "add", "server", "--exposure", "d"]), ["deferred", "direct"]);
	assert.deepEqual(complete(["mcp", "add", "server", "--", "--exp"]), []);
});

test("zsh passes each nested argument separately to _arguments", { skip: !available("zsh") }, () => {
	const out = run("zsh", ["-fc", `
		source dist/completions/_pi
		words=(pi mcp add "my server" --exposure d)
		CURRENT=6
		_arguments() { printf '%s\\n' "$CURRENT" "\${words[@]}"; }
		_pi
	`]);
	assert.deepEqual(out, ["4", "pi", "my server", "--exposure", "d"]);
});

test("pwsh completes partial nested commands, flags, and enum values", { skip: !available("pwsh") }, () => {
	const out = run("pwsh", ["-NoProfile", "-NonInteractive", "-Command", `
		function pi {}
		. ./dist/completions/pi.ps1
		foreach ($line in @("pi mc", "pi mcp add server --exp", "pi mcp add server --exposure d")) {
			(TabExpansion2 $line $line.Length).CompletionMatches.CompletionText
		}
	`]);
	assert.deepEqual(out, ["mcp", "--exposure", "deferred", "direct"]);
});
