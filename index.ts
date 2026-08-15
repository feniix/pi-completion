/**
 * Stable Pi entry point.
 *
 * Keep this file at the package root and keep package.json -> pi.extensions
 * pointed at ./index.ts. Pi uses the configured entry path when rendering the
 * startup extension list, so pointing the manifest at the implementation file
 * would expose `src/extension.ts` (and any future refactor) as the package's
 * Pi-facing surface.
 *
 * The implementation lives in src/extension.ts so the Pi-facing loader remains a
 * single extension while the CLI and shared modules evolve independently under
 * src/. Internal modules are intentionally not re-exported here; only the
 * extension factory is exposed.
 */
export { default } from "./src/extension.ts";
