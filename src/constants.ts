/** Shared constants for the pi-completion package. */

/**
 * The pi agent version this package's completion spec was captured from.
 * It is the single source of truth; the generated artifacts and the runtime
 * install marker derive from it. Bumped only when the pi CLI surface changes.
 */
export const SPEC_VERSION = "0.84.2";

/** Name of the shell environment variable written by `pi-completion install`. */
export const PI_COMPLETION_VERSION_ENV = "PI_COMPLETION_VERSION";

/** Base directory for extension-owned settings (matches pi's agentDir convention). */
export const EXTENSION_ID = "pi-completion";

/** The settings key under which the onboarding countdown is persisted. */
export const ONBOARDING_COUNTDOWN_KEY = "completionWarnCountdown";
