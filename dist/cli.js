#!/usr/bin/env node
/**
 * Runtime CLI: `pi-completion bash|zsh|pwsh|install|uninstall`.
 *
 * Prints pre-built completion scripts from dist/completions/ and manages
 * installation into the user's shell startup files.
 */
import { spawnSync } from "node:child_process";
import { accessSync, constants, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { MIN_PI_VERSION, PI_COMPLETION_VERSION_ENV, SPEC_VERSION, specVersionFor } from "./constants.js";
const ARTIFACT_FILES = {
    bash: "pi.bash",
    zsh: "_pi",
    pwsh: "pi.ps1",
};
/** The block markers used to identify managed sections in shell rc files. */
const BLOCK_START = "# >>> pi-completion >>>";
const BLOCK_END = "# <<< pi-completion <<<";
function artifactPath(shell, version) {
    const dir = version === SPEC_VERSION ? "" : `${version}/`;
    return fileURLToPath(new URL(`../dist/completions/${dir}${ARTIFACT_FILES[shell]}`, import.meta.url));
}
function printHelp() {
    console.log(`pi-completion ${SPEC_VERSION} — shell completion for the pi coding agent

Usage:
  pi-completion <shell>            Print completion script to stdout
                                   (shell: bash | zsh | pwsh)
  pi-completion install <shell>    Install completion into your shell startup file
  pi-completion uninstall <shell>  Remove the installed completion block
  pi-completion --version          Print newest bundled spec version
  pi-completion --help             Show this help

Shells: bash, zsh, pwsh
Selects a compatible completion spec for the pi on PATH (minimum ${MIN_PI_VERSION}).

Examples:
  pi-completion zsh > "\${fpath[1]}/_pi"      # zsh (manual)
  pi-completion install bash                  # bash (edits ~/.bashrc)
  pi-completion install pwsh                  # pwsh (edits \$PROFILE)
  source <(pi-completion bash)                # bash (one-liner, no install)
`);
}
function printVersion() {
    console.log(SPEC_VERSION);
}
/** Get the running pi version (or undefined if pi is unavailable). */
function getPiVersion() {
    const options = { encoding: "utf-8", timeout: 5000 };
    // Windows npm installs use pi.cmd, which cannot be spawned directly by Node.
    const result = process.platform === "win32"
        ? spawnSync("cmd.exe", ["/d", "/s", "/c", "pi --version"], options)
        : spawnSync("pi", ["--version"], options);
    if (result.status !== 0)
        return undefined;
    return result.stdout.trim() || undefined;
}
function selectedSpecVersion() {
    const piVersion = getPiVersion();
    const version = specVersionFor(piVersion);
    if (version === undefined) {
        console.error(`Error: installed pi ${piVersion} is older than the minimum supported version ${MIN_PI_VERSION}. `
            + `Update pi first, or use a pi-completion release that supports your version.`);
        process.exitCode = 1;
    }
    return version;
}
/** Whether `path` exists and is writable by the current user. */
function isWritablePath(path) {
    try {
        accessSync(path, constants.W_OK);
        return true;
    }
    catch {
        return false;
    }
}
/** Whether an existing file, or the nearest existing parent for a new file, is writable. */
function canWriteFile(file) {
    if (existsSync(file))
        return isWritablePath(file);
    let parent = dirname(file);
    while (!existsSync(parent)) {
        const next = dirname(parent);
        if (next === parent)
            return false;
        parent = next;
    }
    return isWritablePath(parent);
}
function bashRcPath() {
    return join(homedir(), ".bashrc");
}
function pwshProfilePath() {
    return (process.env.PROFILE ??
        join(homedir(), ".config", "powershell", "Microsoft.PowerShell_profile.ps1"));
}
function bashBlock() {
    return `${BLOCK_START}\nsource <(pi-completion bash)\n${BLOCK_END}`;
}
function zshBlock(completionDir, version) {
    return (`${BLOCK_START}\n` +
        `fpath=("${completionDir}" $fpath)\n` +
        `export ${PI_COMPLETION_VERSION_ENV}="${version}"\n` +
        `autoload -Uz compinit && compinit\n` +
        `${BLOCK_END}`);
}
function printReadOnlyBashInstructions(file) {
    console.error(`Error: ${file} is read-only (it may be managed by Home Manager).`);
    console.error(`Add this manually to your Home Manager configuration:`);
    console.error(`\nprograms.bash.initExtra = ''`);
    console.error(`  source <(pi-completion bash)`);
    console.error(`'';\n`);
}
function printReadOnlyZshInstructions(file, completionDir, version) {
    console.error(`Error: ${file} is read-only (it may be managed by Home Manager).`);
    console.error(`The completion file was written successfully. Add this manually:`);
    console.error(`\nprograms.zsh.completionInit = ''`);
    console.error(`  fpath=("${completionDir}" $fpath)`);
    console.error(`  export ${PI_COMPLETION_VERSION_ENV}="${version}"`);
    console.error(`  autoload -U compinit && compinit`);
    console.error(`'';\n`);
}
function pwshBlock() {
    return `${BLOCK_START}\npi-completion pwsh | Out-String | Invoke-Expression\n${BLOCK_END}`;
}
/** Append (or replace) a managed block in `file`. */
function appendManagedBlock(file, block) {
    const existing = existsSync(file) ? readFileSync(file, "utf-8") : "";
    if (existing.includes(block)) {
        console.log(`Already installed (found in ${file}).`);
        return;
    }
    let updated;
    if (existing.includes(BLOCK_START) && existing.includes(BLOCK_END)) {
        const start = existing.indexOf(BLOCK_START);
        const end = existing.indexOf(BLOCK_END) + BLOCK_END.length;
        updated = `${existing.slice(0, start)}${block}${existing.slice(end)}`;
    }
    else {
        updated = existing.length > 0 ? `${existing.trimEnd()}\n\n${block}\n` : `${block}\n`;
    }
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, updated);
    console.log(`Installed completion into ${file}.`);
}
/** Remove the managed block from `file`. */
function removeManagedBlock(file) {
    if (!existsSync(file)) {
        console.log(`No completion block found in ${file}.`);
        return;
    }
    const existing = readFileSync(file, "utf-8");
    if (!existing.includes(BLOCK_START)) {
        console.log(`No pi-completion block found in ${file}.`);
        return;
    }
    const start = existing.indexOf(BLOCK_START);
    const end = existing.indexOf(BLOCK_END) + BLOCK_END.length;
    writeFileSync(file, `${existing.slice(0, start)}${existing.slice(end)}`);
    console.log(`Removed pi-completion block from ${file}.`);
}
function install(shell) {
    const version = selectedSpecVersion();
    if (!version)
        return;
    if (shell === "bash") {
        const rc = bashRcPath();
        if (!canWriteFile(rc)) {
            printReadOnlyBashInstructions(rc);
            process.exitCode = 1;
            return;
        }
        appendManagedBlock(rc, bashBlock());
        console.log(`Reload with: source ${rc}`);
    }
    else if (shell === "zsh") {
        const fpath = spawnSync("zsh", ["-c", "print -r -- ${fpath[@]}"], { encoding: "utf-8" }).stdout
            .trim()
            .split(/\s+/)
            .filter(Boolean);
        // Prefer an existing *writable* fpath dir; otherwise create ~/.zfunc.
        const writable = fpath.find(isWritablePath);
        const dir = writable ?? join(homedir(), ".zfunc");
        mkdirSync(dir, { recursive: true });
        const destination = join(dir, "_pi");
        writeFileSync(destination, readFileSync(artifactPath("zsh", version), "utf-8"));
        console.log(`Installed zsh completion into ${destination}.`);
        const rc = join(homedir(), ".zshrc");
        if (!canWriteFile(rc)) {
            printReadOnlyZshInstructions(rc, dir, version);
            process.exitCode = 1;
            return;
        }
        appendManagedBlock(rc, zshBlock(dir, version));
        console.log(`Reload with: source ${rc}`);
    }
    else if (shell === "pwsh") {
        const profile = pwshProfilePath();
        appendManagedBlock(profile, pwshBlock());
        console.log(`Reload with: . $PROFILE`);
    }
}
function uninstall(shell) {
    if (shell === "bash") {
        removeManagedBlock(bashRcPath());
    }
    else if (shell === "zsh") {
        console.log(`For zsh, remove the completion file you wrote (e.g. ${join(homedir(), ".zfunc", "_pi")}).`);
    }
    else if (shell === "pwsh") {
        removeManagedBlock(pwshProfilePath());
    }
}
/** Print a completion script to stdout. */
async function printArtifact(shell) {
    const version = selectedSpecVersion();
    if (!version)
        return;
    const path = artifactPath(shell, version);
    if (!existsSync(path)) {
        console.error(`Error: completion artifact not found at ${path}. Run \`pnpm run generate\`.`);
        process.exitCode = 1;
        return;
    }
    process.stdout.write(await readFile(path, "utf-8"));
}
async function main() {
    const args = process.argv.slice(2);
    const first = args[0];
    if (first === undefined || first === "--help" || first === "-h") {
        printHelp();
        return;
    }
    if (first === "--version" || first === "-V") {
        printVersion();
        return;
    }
    if (first === "install" || first === "uninstall") {
        const shell = args[1];
        if (shell !== "bash" && shell !== "zsh" && shell !== "pwsh") {
            console.error(`Error: ${first} requires a shell (bash | zsh | pwsh).`);
            console.error(`Run \`pi-completion --help\` for usage.`);
            process.exitCode = 1;
            return;
        }
        if (first === "install")
            install(shell);
        else
            uninstall(shell);
        return;
    }
    if (first === "bash" || first === "zsh" || first === "pwsh") {
        await printArtifact(first);
        return;
    }
    console.error(`Error: unknown command "${first}".`);
    printHelp();
    process.exitCode = 1;
}
main();
