#!/usr/bin/env node
"use strict";
/**
 * translate.mjs — pluggable EN→VI translation (Part E3).
 *
 * Default (no TRANSLATE_PROVIDER): NO-OP — leaves "[VI — review]" placeholders in
 * place, which verify-research flags (E2) and the scrub gate blocks (E1), so fake
 * VI can never reach production. Set a provider to fill real Vietnamese.
 *
 * Providers (via env TRANSLATE_PROVIDER):
 *   libretranslate  — POST {q,source,target} to $LIBRETRANSLATE_URL (e.g. self-hosted)
 *
 * Module:  import { translate } from "./translate.mjs"  → translate(texts,"en","vi") → string[]|null[]
 * CLI:     RESEARCH_RUN_DIR=... node translate.mjs      → fills content.json i18n.vi (provider only)
 */
import path from "path";
import { readJsonStrict, writeJson } from "./lib/io.mjs";

export async function translate(texts, from = "en", to = "vi") {
  const provider = process.env.TRANSLATE_PROVIDER;
  if (!provider) return texts.map(() => null); // no-op → caller keeps the placeholder

  if (provider === "libretranslate") {
    const url = process.env.LIBRETRANSLATE_URL;
    if (!url) throw new Error("TRANSLATE_PROVIDER=libretranslate needs LIBRETRANSLATE_URL");
    const out = [];
    for (const q of texts) {
      const res = await fetch(url.replace(/\/$/, "") + "/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ q, source: from, target: to, format: "text" }),
      });
      if (!res.ok) throw new Error(`libretranslate ${res.status}`);
      const j = await res.json();
      out.push(j.translatedText ?? null);
    }
    return out;
  }

  throw new Error(`Unknown TRANSLATE_PROVIDER: ${provider}`);
}

async function main() {
  const runDir = process.env.RESEARCH_RUN_DIR;
  if (!runDir) throw new Error("Set RESEARCH_RUN_DIR");
  const contentPath = path.join(runDir, "content.json");
  const content = readJsonStrict(contentPath);
  const en = content.i18n?.en || {};
  const keys = Object.keys(en);
  if (!process.env.TRANSLATE_PROVIDER) {
    console.log("No TRANSLATE_PROVIDER set — VI left as [VI — review] (verify-research will flag it). No changes written.");
    return;
  }
  const vi = await translate(keys.map((k) => en[k]), "en", "vi");
  content.i18n.vi = content.i18n.vi || {};
  keys.forEach((k, i) => { if (vi[i] != null) content.i18n.vi[k] = vi[i]; });
  writeJson(contentPath, content);
  console.log(`Translated ${keys.length} keys into content.json i18n.vi via ${process.env.TRANSLATE_PROVIDER}.`);
}

// Run as CLI only when invoked directly.
if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith("translate.mjs")) {
  main().catch((e) => { console.error(e.message || e); process.exit(1); });
}
