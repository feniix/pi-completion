/**
 * Compiled bin entry point.
 *
 * Node 22.6+ strip-only TypeScript loader runs the .ts implementation
 * directly, so this shim simply re-exports the CLI entry. The `pi-completion`
 * bin in package.json points here.
 */
import "../src/cli.ts";
