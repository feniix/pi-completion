# pi-completion

Shell completion for the [pi](https://github.com/earendil-works/pi) coding agent — for **zsh**, **bash**, and **pwsh 7**.

Two parts, one package:

1. **A standalone CLI** (`pi-completion`) that prints and installs completion scripts.
2. **An optional pi extension** that checks installation at startup and registers a `/completion-install` slash command.

No changes to pi itself are required.

## Install

From npm after publishing:

```bash
pnpm add -g pi-completion
```

From this local checkout for testing:

```bash
pnpm install
pnpm run build
pnpm add -g .
pi-completion --version
```

Then install the completion for your shell:

```bash
pi-completion install bash     # edits ~/.bashrc
pi-completion install zsh      # writes _pi and edits ~/.zshrc
pi-completion install pwsh     # edits $PROFILE
```

If `~/.bashrc` or `~/.zshrc` is read-only (common with Home Manager), installation exits non-zero and prints the exact `programs.bash.initExtra` or `programs.zsh.completionInit` snippet to add manually. For zsh, `_pi` is still written successfully to the selected writable fpath directory (normally `~/.zfunc`).

Or without installing into a startup file:

```bash
# bash (one-liner, current session only)
source <(pi-completion bash)

# zsh (write the function file into a writable fpath dir, e.g. ~/.zfunc)
pi-completion zsh > "${fpath[1]}/_pi"   # only if fpath[1] is user-writable

# On NixOS/home-manager, fpath and rc targets are read-only store paths. Run:
pi-completion install zsh
# It writes ~/.zfunc/_pi, exits non-zero for the read-only ~/.zshrc, and prints:
# programs.zsh.completionInit = ''
#   fpath=("$HOME/.zfunc" $fpath)
#   export PI_COMPLETION_VERSION="0.84.0"
#   autoload -U compinit && compinit
# '';

# pwsh (current session only)
pi-completion pwsh | Out-String | Invoke-Expression
```

## Commands

```
pi-completion <shell>            Print completion script to stdout
pi-completion install <shell>    Install into your shell startup file
pi-completion uninstall <shell>  Remove the installed block
pi-completion --version          Print the spec version
pi-completion --help             Show help
```

## Using the pi extension

For a one-run test from this checkout:

```bash
pi -e ./extension.ts
```

To register the local checkout as a persistent Pi package:

```bash
pi install "$PWD"
```

After publishing, install it from npm with `pi install npm:pi-completion`. The extension will:

- Warn (in interactive/TUI contexts, at most 3 times) when `pi-completion` is **not installed**.
- Warn when the installed completion spec is **older or newer** than your running pi agent.
- Register the **`/completion-install`** slash command, which detects your shell and prints the exact install command.

Installation state is detected via the `PI_COMPLETION_VERSION` environment variable written by `pi-completion install`. When that env var is present, the completion script has been loaded — it is the source of truth.

## How versioning works

`SPEC_VERSION` (in `src/constants.ts`) records the pi agent version this spec was captured from, and matches the pi package version. It is bumped **only when the pi CLI surface changes** (never for cosmetic releases).

- `pi-completion install` refuses to install a spec newer than the installed `pi` (`pi --version`).
- The extension warns if `PI_COMPLETION_VERSION` and the running pi version diverge.

## Development

```bash
npm install
npm run generate     # emit dist/completions/{_pi,pi.bash,pi.ps1} from src/spec.ts
npm run typecheck    # tsc --noEmit
npm test             # node --test
npm run check:drift  # compare src/spec.ts against `pi --help`
```

### Updating the spec when pi changes

1. Read the new pi `--help` output (and each subcommand's `--help`).
2. Update `src/spec.ts` and bump `SPEC_VERSION` in `src/constants.ts`.
3. Run `npm run generate` and commit the regenerated `dist/completions/`.
4. `npm run check:drift` (or CI) verifies no drift remains.

`src/spec.ts` is the single source of truth; the generated artifacts are derived from it.
