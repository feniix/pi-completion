---
description: Regenerate the pi-completion spec from a pi CLI version and bump SPEC_VERSION if the surface changed
argument-hint: "<pi-version>"
---

You are updating the shell-completion spec for the pi coding agent, in the `pi-completion` package. The spec (`src/spec.ts`) is the single source of truth for the pi CLI surface; the bash/zsh/pwsh completion scripts in `dist/completions/` are generated from it by `scripts/generate.mjs`.

Target pi version: `${1:-the version currently installed on PATH}`.

## Steps

1. **Discover the CLI surface.** Run these and read their output carefully:
   - `pi --help`
   - `pi install --help`, `pi remove --help`, `pi update --help`, `pi list --help`, `pi config --help`
   - `pi auth --help` (and note the nested `print-api-key` / `print-bearer-token` subcommands and their flags)
   - Also read the pi source if available: `packages/coding-agent/src/cli/args.ts`, `src/package-manager-cli.ts`, `src/cli/credential-print.ts` (these are the canonical definitions).

2. **Diff against `src/spec.ts`.** Determine what changed:
   - New flags, removed flags, renamed flags
   - New/removed/renamed subcommands or aliases
   - Changed enum values (e.g. `--mode`, `--thinking`, `--tui-mode`)
   - Changed value arity (a flag now takes a value, or no longer does)

3. **Update `src/spec.ts`** to match the target version exactly. Keep flags in the same order the help lists them. Preserve the existing structure: `TOP_LEVEL_FLAGS`, `SUBCOMMANDS` (with `aliases`, `positional`, `flags`, and nested `subcommands` for `auth`).

4. **Decide on `SPEC_VERSION`** in `src/constants.ts`:
   - If the CLI surface changed, set `SPEC_VERSION` to the target pi version (e.g. `0.85.0`).
   - If only cosmetic help text changed (no surface change), leave `SPEC_VERSION` unchanged.

5. **Regenerate and verify** (run from the package root):
   ```bash
   pnpm run generate      # rewrites dist/completions/
   pnpm run typecheck
   pnpm test
   pnpm run check:drift   # must pass: "No drift detected"
   ```

6. **Syntax-check the artifacts:**
   ```bash
   bash -n dist/completions/pi.bash
   zsh -n dist/completions/_pi
   ```

7. **Summarize** the surface changes you made and confirm whether `SPEC_VERSION` was bumped (and why). If `check:drift` reports any flags in pi's help that are missing from the spec, that is an error to fix, not to work around.

## Rules

- Never add flags to the spec that `pi --help` does not advertise.
- Do not hand-edit `dist/completions/*`; always regenerate from the spec.
- Do not change `SPEC_VERSION` for a version with no CLI surface change.
- Keep `src/constants.ts` as the only place `SPEC_VERSION` is defined (it is re-exported by `src/spec.ts`).
