/**
 * Shell-agnostic helpers for generating completion scripts from the spec.
 */

import type { SpecVersion } from "./constants.ts";
import { specFor, type Flag, type Subcommand } from "./spec.ts";

export interface FlatSubcommand {
	name: string;
	aliases: string[];
	description: string;
	positional?: string;
	flags: Flag[];
	/** The parent chain, e.g. ["auth"] for `auth print-api-key`. Empty for top-level. */
	parents: string[];
	/** Direct nested subcommands (only for parent nodes like `auth`). */
	subcommands?: Subcommand[];
}

/** Flatten the subcommand tree (including aliases) into a list with parent chains. */
export function flattenSubcommands(subcommands = specFor().subcommands): FlatSubcommand[] {
	const result: FlatSubcommand[] = [];
	function walk(subs: readonly Subcommand[], parents: string[]): void {
		for (const sub of subs) {
			result.push({
				name: sub.name,
				aliases: sub.aliases ?? [],
				description: sub.description,
				positional: sub.positional,
				flags: sub.flags ?? [],
				parents,
				subcommands: sub.subcommands,
			});
			if (sub.subcommands) {
				walk(sub.subcommands, [...parents, sub.name]);
			}
		}
	}
	walk(subcommands, []);
	return result;
}

export interface CompletionWord {
	/** The literal token to insert, e.g. "--model". */
	word: string;
	/** Short description for shells that support it (zsh). */
	description: string;
}

/** Render a flag's candidate words (long and short forms). */
export function flagWords(flag: Flag): CompletionWord[] {
	const words: CompletionWord[] = [];
	if (flag.long) {
		words.push({ word: `--${flag.long}`, description: flag.description });
	}
	if (flag.short) {
		words.push({ word: `-${flag.short}`, description: flag.description });
	}
	return words;
}

/** All flag words for a set of flags (deduplicated by word). */
export function allFlagWords(flags: readonly Flag[]): CompletionWord[] {
	const seen = new Set<string>();
	const result: CompletionWord[] = [];
	for (const flag of flags) {
		for (const w of flagWords(flag)) {
			if (!seen.has(w.word)) {
				seen.add(w.word);
				result.push(w);
			}
		}
	}
	return result;
}

/** Candidate words for all top-level flags. */
export function topLevelFlagWords(version?: SpecVersion): CompletionWord[] {
	return allFlagWords(specFor(version).flags);
}

/** Candidate words for all subcommands and their aliases. */
export function subcommandWords(subcommands = specFor().subcommands): CompletionWord[] {
	const result: CompletionWord[] = [];
	for (const sub of flattenSubcommands(subcommands)) {
		if (sub.parents.length > 0) continue; // only top-level subcommands
		result.push({ word: sub.name, description: sub.description });
		for (const alias of sub.aliases) {
			result.push({ word: alias, description: `${sub.description} (alias of ${sub.name})` });
		}
	}
	return result;
}

/** Find the subcommand that matches a name or alias. */
export function findSubcommand(name: string): FlatSubcommand | undefined {
	for (const sub of flattenSubcommands()) {
		if (sub.name === name || sub.aliases.includes(name)) {
			return sub;
		}
	}
	return undefined;
}

/** The enum values for a flag, if it is an enum flag. */
export function enumValuesFor(flag: Flag | undefined): string[] | undefined {
	if (flag?.value.type === "enum") {
		return [...flag.value.values];
	}
	return undefined;
}

/** Does this flag take a value that follows it as a separate token? */
export function flagTakesValue(flag: Flag | undefined): boolean {
	if (!flag) return false;
	return flag.value.type === "free" || flag.value.type === "enum" || flag.value.type === "file" || flag.value.type === "dir";
}

export function hasOptionalValue(flag: Flag | undefined): boolean {
	return flag?.value.type === "optional-value";
}

export function flagLong(flag: Flag | undefined): string | undefined {
	return flag?.long ? `--${flag.long}` : undefined;
}

export function flagShort(flag: Flag | undefined): string | undefined {
	return flag?.short ? `-${flag.short}` : undefined;
}

/** Look up a top-level flag by its long or short form (dash-stripped). */
export function findTopLevelFlag(token: string): Flag | undefined {
	return specFor().flags.find((f) => f.long === token || f.short === token);
}

/** Look up a flag within a subcommand's flags by long/short form. */
export function findFlagIn(flags: readonly Flag[], token: string): Flag | undefined {
	return flags.find((f) => f.long === token || f.short === token);
}
