#!/usr/bin/env node
"use strict";
/** io.test.mjs — A1 (CRLF/BOM .env parse) + A2 (preflight hints). */
import assert from "assert";
import fs from "fs";
import os from "os";
import path from "path";
import { loadEnv } from "../lib/io.mjs";
import { preflight, netOk } from "../lib/preflight.mjs";

const tmp = path.join(os.tmpdir(), "io-test-" + process.pid + ".env");

try {
  // A1 — a CRLF + BOM .env parses with no trailing \r in the value
  fs.writeFileSync(tmp, "﻿APIFY_TOKEN=abc123\r\n# comment\r\nFOO = bar \r\n");
  delete process.env.APIFY_TOKEN; delete process.env.FOO;
  loadEnv(tmp);
  assert.strictEqual(process.env.APIFY_TOKEN, "abc123", "A1: CRLF token must parse without \\r");
  assert.strictEqual(process.env.FOO, "bar", "A1: trailing-space value must be trimmed");

  // A2 — preflight names the apify-token gap with a hint
  delete process.env.APIFY_TOKEN;
  const checks = await preflight({ needApify: true });
  const tok = checks.find((c) => c.name === "apify-token");
  assert.ok(tok && tok.ok === false, "A2: apify-token check must be false when unset");
  assert.ok(/APIFY_TOKEN/.test(tok.hint), "A2: hint must mention APIFY_TOKEN");
  assert.ok(checks.find((c) => c.name === "network-egress"), "A2: network-egress check present");
  assert.strictEqual(typeof netOk(checks), "boolean", "A2: netOk returns a boolean");

  process.env.APIFY_TOKEN = "x";
  const checks2 = await preflight({ needApify: true });
  assert.ok(checks2.find((c) => c.name === "apify-token").ok === true, "A2: apify-token true when set");

  console.log("✓ io.test.mjs passed (CRLF/BOM .env + preflight hints)");
} finally {
  try { fs.unlinkSync(tmp); } catch (_) {}
}
