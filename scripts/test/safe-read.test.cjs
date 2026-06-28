"use strict";
/*
 * safe-read.test.cjs — unit test for the strict reader (Part C5).
 * Asserts readTextStrict THROWS on a NUL byte and on a simulated short read,
 * and returns content for a clean file.
 *
 * Run: node scripts/test/safe-read.test.cjs
 */
const assert = require("assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { readTextStrict } = require("../lib/safe-read.cjs");

const tmp = path.join(os.tmpdir(), "safe-read-test-" + process.pid + ".txt");

function expectThrow(fn, label) {
  let threw = false;
  try { fn(); } catch (_) { threw = true; }
  assert.ok(threw, "expected throw: " + label);
}

try {
  // 1. NUL byte (the exact padding-corruption failure) → throws
  fs.writeFileSync(tmp, Buffer.concat([Buffer.from("hello"), Buffer.from([0]), Buffer.from("world")]));
  expectThrow(() => readTextStrict(tmp, { retries: 1, delayMs: 0 }), "NUL byte");

  // 2. clean file → returns content
  fs.writeFileSync(tmp, "clean content");
  assert.strictEqual(readTextStrict(tmp, { retries: 1, delayMs: 0 }), "clean content");

  // 3. simulated short read (statSize > bytes returned) → throws
  fs.writeFileSync(tmp, "abcdefghij");
  const realRead = fs.readFileSync;
  fs.readFileSync = function (f, ...a) {
    const b = realRead.call(fs, f, ...a);
    return Buffer.isBuffer(b) ? b.slice(0, 3) : b; // simulate truncation
  };
  try {
    expectThrow(() => readTextStrict(tmp, { retries: 2, delayMs: 0 }), "short read");
  } finally {
    fs.readFileSync = realRead;
  }

  console.log("✓ safe-read.test.cjs passed (NUL + short-read throw, clean read OK)");
} finally {
  try { fs.unlinkSync(tmp); } catch (_) {}
}
