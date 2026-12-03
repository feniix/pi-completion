import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import { fileURLToPath } from "node:url";

const cli = fileURLToPath(new URL("../dist/cli.js", import.meta.url));

function sandbox(t: TestContext) {
	const dir = mkdtempSync(join(tmpdir(), "pi-completion-cli-"));
	t.after(() => rmSync(dir, { recursive: true, force: true }));
	const windows = process.platform === "win32";
	return {
		dir,
		pi(version: string) {
			writeFileSync(join(dir, windows ? "pi.cmd" : "pi"),
				windows ? `@echo ${version}\r\n` : `#!/bin/sh\nprintf '%s\\n' '${version}'\n`, { mode: 0o755 });
		},
		run(...args: string[]) {
			return spawnSync(process.execPath, [cli, ...args], {
				cwd: dir,
				env: { ...process.env, PATH: dir, HOME: dir, USERPROFILE: dir, PROFILE: join(dir, "profile.ps1") },
				encoding: "utf8",
			});
		},
	};
}

test("the CLI selects compatible artifacts across Pi 1.x", (t) => {
	const tmp = sandbox(t);
	assert.match(tmp.run("bash").stdout, /PI_COMPLETION_VERSION="1\.7\.0"/, "without Pi, use the latest spec");
	for (const [pi, spec] of [["1.0.0", "1.0.0"], ["1.4.0", "1.0.4"], ["1.5.0", "1.5.0"], ["1.6.1", "1.5.1"], ["1.8.0", "1.7.0"]]) {
		tmp.pi(pi);
		for (const shell of ["bash", "zsh", "pwsh"]) {
			const result = tmp.run(shell);
			assert.equal(result.status, 0, result.stderr);
			assert.ok(result.stdout.includes(`spec version ${spec}`), `${shell} on Pi ${pi}`);
		}
	}
});

test("the installer accepts Pi 1.0.0 but refuses Pi 0.x before writing a profile", (t) => {
	const tmp = sandbox(t);
	const profile = join(tmp.dir, "profile.ps1");
	tmp.pi("0.84.2");
	const refused = tmp.run("install", "pwsh");
	assert.equal(refused.status, 1);
	assert.match(refused.stderr, /older than the minimum supported version 1\.0\.0/);
	assert.ok(!existsSync(profile));

	tmp.pi("1.0.0");
	const installed = tmp.run("install", "pwsh");
	assert.equal(installed.status, 0, installed.stderr);
	assert.match(readFileSync(profile, "utf8"), /pi-completion pwsh/);
});

test("zsh install writes a matching artifact and startup marker", { skip: process.platform === "win32" }, (t) => {
	const tmp = sandbox(t);
	tmp.pi("1.2.0");
	// Stub zsh's fpath query so the installer never writes to a live fpath.
	writeFileSync(join(tmp.dir, "zsh"), "#!/bin/sh\nprintf '%s\\n' \"$HOME\"\n", { mode: 0o755 });
	const result = tmp.run("install", "zsh");
	assert.equal(result.status, 0, result.stderr);
	for (const file of ["_pi", ".zshrc"]) {
		assert.match(readFileSync(join(tmp.dir, file), "utf8"), /PI_COMPLETION_VERSION="1\.0\.4"/);
	}
});
