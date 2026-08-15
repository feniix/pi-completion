# AGENTS.md

`pi-completion` is a standalone package that provides shell completion for the pi coding agent CLI (zsh, bash, pwsh 7) without modifying pi itself. It ships two parts:

1. **A standalone CLI** (`pi-completion`, bin `dist/cli.js`) that prints/installs completion scripts.
2. **A pi extension** (root `index.ts` shim re-exporting `src/extension.ts`) that checks installation at startup and registers the `/completion-install` slash command. The manifest (`package.json` -> `pi.extensions`) must point only at `./index.ts`; `src/extension.ts` is the implementation and must not be listed as an entry.

`src/spec.ts` is the single source of truth for the pi CLI surface. The bash/zsh/pwsh generators emit `dist/completions/` from it. `SPEC_VERSION` (in `src/constants.ts`) is the pi agent version the spec was captured from; it is bumped **only when the pi CLI surface changes**.

## Commands

```bash
pnpm install
pnpm run generate     # emit dist/completions/{_pi,pi.bash,pi.ps1} from src/spec.ts
pnpm run build        # generate scripts + compile the standalone CLI to dist/cli.js
pnpm run typecheck    # tsc --noEmit
pnpm test             # node --test
pnpm run check:drift  # compare src/spec.ts against `pi --help`
```

The standalone CLI is compiled to JavaScript with `tsconfig.build.json`; Node does not strip TypeScript under `node_modules`. Pi still loads `src/extension.ts` and its shared `.ts` modules directly, so keep all extension-reachable source compatible with strip-only TypeScript (no `enum`, parameter properties, or decorators).

`index.ts` is a thin package-root shim that re-exports the default factory from `src/extension.ts`. Keep `package.json` -> `pi.extensions` pointed at `./index.ts` and do not re-export internal modules from the shim.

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
