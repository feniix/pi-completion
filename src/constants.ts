/** Shared constants for the pi-completion package. */

import { compareSemver, isSemver } from "./semver.ts";

/**
 * Most recent Pi release that changed the CLI completion surface.
 * The latest generated artifacts and the runtime install marker derive from it.
 */
export const SPEC_VERSION = "1.7.0";
export const TESTED_PI_VERSION = "1.8.0";

/** One spec and artifact set per CLI surface, not per Pi release. */
export const SPEC_VERSIONS = ["1.0.0", "1.0.4", "1.5.0", "1.5.1", SPEC_VERSION] as const;
export const MIN_PI_VERSION = SPEC_VERSIONS[0];
export type SpecVersion = (typeof SPEC_VERSIONS)[number];

/** Select the newest spec no newer than Pi; undefined means Pi is too old. */
export function specVersionFor(piVersion: string | undefined): SpecVersion | undefined {
	if (!piVersion || !isSemver(piVersion)) return SPEC_VERSION;
	let selected: SpecVersion | undefined;
	for (const version of SPEC_VERSIONS) {
		if (compareSemver(version, piVersion) > 0) break;
		selected = version;
	}
	return selected;
}

/** Name of the shell environment variable written by `pi-completion install`. */
export const PI_COMPLETION_VERSION_ENV = "PI_COMPLETION_VERSION";

/** Base directory for extension-owned settings (matches pi's agentDir convention). */
export const EXTENSION_ID = "pi-completion";

/** The settings key under which the onboarding countdown is persisted. */
export const ONBOARDING_COUNTDOWN_KEY = "completionWarnCountdown";
