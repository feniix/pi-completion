/**
 * Pi extension for pi-completion.
 *
 * Responsibilities:
 *  1. On startup, warn (interactive/TUI contexts only) when the pi-completion
 *     CLI is not installed, or when its spec does not match the running pi
 *     agent's CLI surface. A persisted countdown prevents nagging.
 *  2. Register the /completion-install slash command that detects the shell,
 *     shows the install command, and prints reload instructions.
 *
 * Installation state is detected purely via the PI_COMPLETION_VERSION env var
 * written by `pi-completion install` — when that env var is present, the
 * completion script is loaded (source of truth).
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { getAgentDir, VERSION } from "@earendil-works/pi-coding-agent";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import {
	EXTENSION_ID,
	ONBOARDING_COUNTDOWN_KEY,
	PI_COMPLETION_VERSION_ENV,
	TESTED_PI_VERSION,
	specVersionFor,
} from "./constants.ts";
import { compareSemver, isSemver } from "./semver.ts";

const ONBOARDING_WARN_MAX = 3;

interface CompletionSettings {
	[ONBOARDING_COUNTDOWN_KEY]?: number;
}

function settingsPath(): string {
	return join(getAgentDir(), "extension-settings", `${EXTENSION_ID}.json`);
}

function readSettings(): CompletionSettings {
	try {
		if (!existsSync(settingsPath())) return {};
		const raw = readFileSync(settingsPath(), "utf-8");
		const parsed = JSON.parse(raw) as CompletionSettings;
		if (typeof parsed !== "object" || parsed === null) return {};
		return parsed;
	} catch {
		return {};
	}
}

function writeSettings(settings: CompletionSettings): void {
	const dir = join(getAgentDir(), "extension-settings");
	mkdirSync(dir, { recursive: true });
	writeFileSync(settingsPath(), `${JSON.stringify(settings, null, 2)}\n`);
}

/** Serialize a settings mutation (cheap in-process queue, like newapi). */
let settingsQueue: Promise<void> = Promise.resolve();
function updateSettings(mutator: (settings: CompletionSettings) => boolean): Promise<void> {
	const next = settingsQueue.then(() => {
		const settings = readSettings();
		if (mutator(settings)) writeSettings(settings);
	});
	settingsQueue = next.catch(() => {});
	return next;
}

function warn(message: string): void {
	console.warn(`pi-completion: ${message}`);
}

export default function piCompletionExtension(pi: ExtensionAPI): void {
	// On each interactive session start, evaluate installation state and warn
	// at most ONBOARDING_WARN_MAX times (persisted) when not installed.
	pi.on("session_start", (_event, ctx) => {
		if (ctx.mode !== "tui") return;

		// Read fresh each session: the shell environment (source of truth for
		// whether the completion script is loaded) may change between sessions.
		const installed = process.env[PI_COMPLETION_VERSION_ENV];

		if (!installed) {
			const settings = readSettings();
			const countdown = settings[ONBOARDING_COUNTDOWN_KEY] ?? ONBOARDING_WARN_MAX;
			if (countdown > 0) {
				warn("not installed — run /completion-install to set up shell completion for pi.");
				void updateSettings((latest) => {
					latest[ONBOARDING_COUNTDOWN_KEY] = countdown - 1;
					return true;
				});
			}
			return;
		}

		if (isSemver(installed) && isSemver(VERSION)) {
			const expected = compareSemver(VERSION, TESTED_PI_VERSION) <= 0 ? specVersionFor(VERSION) ?? VERSION : VERSION;
			if (compareSemver(installed, expected) < 0) {
				warn(
					`completions (${installed}) are older than the spec for pi ${VERSION} (${expected}). ` +
						`Reload your shell, or update pi-completion and run pi-completion install <shell>.`,
				);
			} else if (compareSemver(installed, VERSION) > 0) {
				warn(
					`completions (${installed}) target a newer pi than the running ${VERSION}. ` +
						`Install a matching pi-completion version.`,
				);
			}
		}
	});

	pi.registerCommand("completion-install", {
		description: "Install shell completion (bash/zsh/pwsh) for the pi CLI",
		handler: async (_args, ctx) => {
			const shell = process.env.SHELL ?? "";
			const detected = shell.includes("zsh") ? "zsh" : shell.includes("bash") ? "bash" : undefined;

			if (detected === undefined) {
				ctx.ui.notify(
					`Could not detect your shell from $SHELL ("${shell}"). ` +
						`Run one of these manually:\n` +
						`  pi-completion install bash\n` +
						`  pi-completion install zsh\n` +
						`  pi-completion install pwsh\n` +
						`Then restart your shell.`,
					"warning",
				);
				return;
			}

			ctx.ui.notify(
				`Detected shell: ${detected}. Run this to install completion:\n` +
					`  pi-completion install ${detected}\n` +
					`(if pi-completion is not on PATH, install it first: npm i -g pi-completion)\n` +
					`Then restart your shell or source your profile.`,
				"info",
			);
		},
	});
}
