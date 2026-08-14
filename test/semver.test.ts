import { test } from "node:test";
import assert from "node:assert/strict";
import { compareSemver, isSemver } from "../src/semver.ts";

test("compareSemver orders versions correctly", () => {
	assert.equal(compareSemver("0.84.0", "0.84.0"), 0);
	assert.equal(compareSemver("0.83.0", "0.84.0"), -1);
	assert.equal(compareSemver("0.84.1", "0.84.0"), 1);
	assert.equal(compareSemver("1.0.0", "0.99.0"), 1);
	assert.equal(compareSemver("0.9.0", "0.10.0"), -1);
});

test("isSemver accepts MAJOR.MINOR.PATCH only", () => {
	assert.equal(isSemver("0.84.0"), true);
	assert.equal(isSemver("1.2.3"), true);
	assert.equal(isSemver("0.84"), false);
	assert.equal(isSemver("v0.84.0"), false);
	assert.equal(isSemver("not-a-version"), false);
});
