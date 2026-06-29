"use strict";
/*
 * amenities.test.cjs — unit test for the amenity engine in js/render-core.js.
 * Asserts: amenityRows preserves catalog order + drops unknown keys;
 * amenitySchema emits one LocationFeatureSpecification per enabled key and the
 * petsAllowed flag iff dogsWelcome is enabled; amenitySectionHTML groups into
 * non-empty groups in AMENITY_GROUPS order and returns "" when nothing enabled.
 *
 * Run: node scripts/test/amenities.test.cjs
 */
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const root = path.resolve(__dirname, "..", "..");
const shim = { window: {} };
shim.window.window = shim.window;
const ctx = vm.createContext(shim);
const code = fs.readFileSync(path.join(root, "js", "render-core.js"), "utf8");
vm.runInContext(code, ctx);
const RC = shim.window.RenderCore;

assert.ok(RC && typeof RC.amenitySectionHTML === "function", "RenderCore.amenitySectionHTML exported");

// 1. amenitySectionHTML: order follows the catalog, not the input; unknown keys dropped.
const catalogKeys = RC.AMENITIES_CATALOG.map((a) => a.key);
const sectionEnabled = ["scooterParking", "familyFriendly", "bogusKey", "freeWifi"];
const html = RC.amenitySectionHTML(sectionEnabled, "en");

// familyFriendly (Families) must appear before freeWifi (Work) before scooterParking (Getting here)
const iFamily = html.indexOf("Family friendly");
const iWifi = html.indexOf("Free Wi-Fi");
const iScooter = html.indexOf("Scooter parking");
assert.ok(iFamily !== -1 && iWifi !== -1 && iScooter !== -1, "all enabled labels present");
assert.ok(iFamily < iWifi && iWifi < iScooter, "labels render in catalog/group order");
assert.ok(!html.includes("bogusKey"), "unknown key dropped");

// group titles present for non-empty groups, absent for empty ones
assert.ok(html.includes("Families") && html.includes("Work & connectivity") && html.includes("Getting here"), "non-empty group titles present");
assert.ok(!html.includes("Pets"), "empty group title omitted");
assert.ok(html.includes('role="list"'), "amenity-grid carries role=list");

// 2. empty / unknown-only input → ""
assert.strictEqual(RC.amenitySectionHTML([], "en"), "", "empty input → empty string");
assert.strictEqual(RC.amenitySectionHTML(["bogusKey"], "en"), "", "unknown-only input → empty string");

// 3. bilingual: VI labels + group titles
const vi = RC.amenitySectionHTML(["familyFriendly", "freeWifi"], "vi");
assert.ok(vi.includes("Phù hợp gia đình") && vi.includes("Gia đình"), "VI label + group title");

// 4. amenitySchema: one feature per enabled key, pets flag iff dogsWelcome.
const s1 = RC.amenitySchema(["freeWifi", "garden", "bogusKey"]);
assert.strictEqual(s1.features.length, 2, "schema drops unknown keys");
assert.strictEqual(s1.features[0]["@type"], "LocationFeatureSpecification", "feature @type");
assert.strictEqual(s1.features[0].value, true, "feature value true");
assert.strictEqual(s1.petsAllowed, false, "no pets without dogsWelcome");
const s2 = RC.amenitySchema(["dogsWelcome"]);
assert.strictEqual(s2.petsAllowed, true, "pets true with dogsWelcome");

// 5. every catalog row has a known group.
const groupIds = RC.AMENITY_GROUPS.map((g) => g.id);
for (const a of RC.AMENITIES_CATALOG) {
  assert.ok(groupIds.indexOf(a.group) !== -1, "catalog row " + a.key + " maps to a known group");
}

console.log("✓ amenities.test.cjs passed (" + catalogKeys.length + " catalog keys, " + groupIds.length + " groups)");
