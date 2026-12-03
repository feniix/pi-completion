/**
 * Minimal semver comparison for MAJOR.MINOR.PATCH strings.
 * Returns negative if a < b, 0 if equal, positive if a > b.
 * Non-numeric segments are compared as strings; missing segments count as 0.
 */
export function parseSemver(version) {
    const parts = version.trim().split(".").map((p) => p.trim());
    const major = Number.parseInt(parts[0] ?? "0", 10);
    const minor = Number.parseInt(parts[1] ?? "0", 10);
    const patch = Number.parseInt(parts[2] ?? "0", 10);
    if ([major, minor, patch].some((n) => Number.isNaN(n))) {
        throw new Error(`Invalid semantic version: "${version}"`);
    }
    return [major, minor, patch];
}
export function compareSemver(a, b) {
    const [aMajor, aMinor, aPatch] = parseSemver(a);
    const [bMajor, bMinor, bPatch] = parseSemver(b);
    if (aMajor !== bMajor)
        return aMajor - bMajor;
    if (aMinor !== bMinor)
        return aMinor - bMinor;
    return aPatch - bPatch;
}
/** Is `candidate` a valid semver of shape MAJOR.MINOR.PATCH? */
export function isSemver(candidate) {
    try {
        parseSemver(candidate);
        return /^\d+\.\d+\.\d+$/.test(candidate.trim());
    }
    catch {
        return false;
    }
}
