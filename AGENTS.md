# AGENTS.md

`pi-completion` is a standalone package that provides shell completion for the pi coding agent CLI (zsh, bash, pwsh 7) without modifying pi itself. It ships two parts:

1. **A standalone CLI** (`pi-completion`, bin `dist/cli.js`) that prints/installs completion scripts.
2. **A pi extension** (`extension.ts`) that checks installation at startup and registers the `/completion-install` slash command.

`src/spec.ts` is the single source of truth for the pi CLI surface. The bash/zsh/pwsh generators emit `dist/completions/` from it. `SPEC_VERSION` (in `src/constants.ts`) is the pi agent version the spec was captured from; it is bumped **only when the pi CLI surface changes**.

## Commands

```bash
pnpm install
pnpm run generate     # emit dist/completions/{_pi,pi.bash,pi.ps1} from src/spec.ts
pnpm run typecheck    # tsc --noEmit
pnpm test             # node --test
pnpm run check:drift  # compare src/spec.ts against `pi --help`
```

Node 22.6+ strip-only TS loader runs `.ts` directly (no build step), so `dist/cli.js` is a thin shim to `../src/cli.ts`. No TS-only runtime syntax (no `enum`, no parameter properties, no decorators).

## Conventions

- pnpm for all package operations (no npm).
- Tabs for indentation.
- `src/spec.ts` + `src/constants.ts` are the only hand-edited spec inputs; everything else is derived.
- When pi's CLI changes: update `src/spec.ts`, bump `SPEC_VERSION`, run `pnpm run generate`, commit regenerated `dist/completions/`, and `pnpm run check:drift` must pass.
- The env var `PI_COMPLETION_VERSION` (written by `pi-completion install`) is the sole source of truth for "is completion installed"; never add a file-based fallback.

## Versioning

- `SPEC_VERSION` matches the pi package version (e.g. `0.84.0`), bumped only on CLI surface changes.
- `pi-completion install` refuses a spec newer than the installed `pi --version`.
- The extension warns (TUI only, countdown-gated) when `PI_COMPLETION_VERSION` is missing or mismatched with the running pi version.
