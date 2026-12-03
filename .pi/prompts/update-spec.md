---
description: Regenerate the pi-completion spec from a pi CLI version and bump SPEC_VERSION if the surface changed
argument-hint: "<pi-version>"
---

You are updating the shell-completion spec for the pi coding agent, in the `pi-completion` package. The spec (`src/spec.ts`) is the single source of truth for the pi CLI surface; the bash/zsh/pwsh completion scripts in `dist/completions/` are generated from it by `scripts/generate.mjs`.

Target pi version: `${1:-the version currently installed on PATH}`.

## Steps

1. **Discover the CLI surface.** Run these and read their output carefully:
   - `pi --no-extensions --no-approve --help`
   - `pi install --help`, `pi remove --help`, `pi update --help`, `pi list --help`, `pi config --help`
   - `pi auth --help`, `pi mcp --help` (including the nested commands and their flags)
   - Also read the pi source if available: `packages/coding-agent/src/cli/args.ts`, `src/package-manager-cli.ts`, `src/cli/credential-print.ts` (these are the canonical definitions).

2. **Diff against `src/spec.ts`.** Determine what changed:
   - New flags, removed flags, renamed flags
   - New/removed/renamed subcommands or aliases
   - Changed enum values (e.g. `--mode`, `--thinking`, `--tui-mode`)
   - Changed value arity (a flag now takes a value, or no longer does)

3. **Update `src/spec.ts`** to match the target version exactly. Keep flags in help order. Use `since` and `until` to preserve the earlier CLI surfaces; for a changed flag, gate the old and new entries separately.

4. **Decide on `SPEC_VERSION`** in `src/constants.ts`:
   - If the CLI surface changed, retain the previous `SPEC_VERSION` in `SPEC_VERSIONS` and make the target release the new `SPEC_VERSION`.
   - If only cosmetic help text changed (no surface change), leave `SPEC_VERSION` unchanged.
   - Once verified, advance `TESTED_PI_VERSION` and the pinned Pi dev dependency to the target release.

5. **Regenerate and verify** (run from the package root):
   ```bash
   pnpm run build         # rewrites dist/completions/ and the standalone CLI
   pnpm run typecheck
   pnpm test
   pnpm run check:drift   # must pass: "No drift detected"
   ```
   Run `pnpm run check:drift <path-to-pi>` against previous affected releases too. Keep the CI drift checks covering each distinct surface.

6. **Syntax-check the artifacts:**
   ```bash
   bash -n dist/completions/pi.bash
   zsh -n dist/completions/_pi
   ```

7. **Include** the generated `dist/` changes. Summarize which surfaces changed and whether `SPEC_VERSION` was bumped. Fix any drift in the spec.

## Rules

- Never add flags to the spec that `pi --help` does not advertise.
- Do not hand-edit `dist/completions/*`; always regenerate from the spec.
- Do not change `SPEC_VERSION` for a version with no CLI surface change.
- Keep `src/constants.ts` as the only place `SPEC_VERSION` is defined (it is re-exported by `src/spec.ts`).
