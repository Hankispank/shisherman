#!/usr/bin/env node
"use strict";
/**
 * verify-research.mjs — Phase 5: research.json vs required-fields → CHECKLIST.md + MISSING.md
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { readJsonStrict } from "./lib/io.mjs";
import { classifyFields, buildMissing, validateResearch } from "./lib/schema.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SPEC = path.join(__dirname, "..", "spec", "required-fields.json");

function statusIcon(s) {
  if (s === "found") return "✓";
  if (s === "drafted") return "⚠ drafted";
  if (s === "needs-confirm") return "⚠ confirm";
  return "✗ missing";
}

async function main() {
  const runDir = process.env.RESEARCH_RUN_DIR;
  if (!runDir) throw new Error("Set RESEARCH_RUN_DIR");

  const research = readJsonStrict(path.join(runDir, "research.json"));
  const spec = readJsonStrict(SPEC);
  const errors = validateResearch(research);
  const rows = classifyFields(research, spec);
  const missing = buildMissing(rows, spec.missingHints || {});

  const photoCov = research.photos?.coverage || {};
  let checklist = `# Research checklist\n\nGenerated: ${new Date().toISOString()}\n\n`;
  if (errors.length) {
    checklist += `## Schema errors\n\n${errors.map((e) => `- ${e}`).join("\n")}\n\n`;
  }

  checklist += `## Photo coverage\n\n`;
  checklist += `- Downloaded: ${photoCov.downloaded ?? "?"} / ${photoCov.uniqueUrls ?? "?"} URLs\n`;
  checklist += `- Owner photos: ${photoCov.ownerCount ?? research.photos?.ownerCount ?? 0}\n`;
  checklist += `- User photos: ${photoCov.userCount ?? research.photos?.userCount ?? 0}\n`;
  checklist += `- Stated count on Maps: ${photoCov.statedPhotoCount ?? "unknown"}\n`;
  checklist += `- Failed downloads: ${photoCov.failed ?? 0}\n\n`;

  // ── Completeness gates (E2 + C4): turn silent gaps into explicit statuses ──
  const gates = [];
  const menuItems = research.menu?.items || [];
  if (menuItems.length <= 1 || menuItems.some((it) => Number(it.price) === 0)) {
    gates.push("✗ menu not curated — add real dishes with prices (placeholder/unpriced detected).");
  }
  const viVals = Object.values(research.i18n?.vi || {}).map(String);
  if (viVals.length && viVals.every((v) => v.startsWith("[VI — review]"))) {
    gates.push("⚠ VI untranslated — every value is [VI — review]. Provide real Vietnamese (translate.mjs / TRANSLATE_PROVIDER).");
  } else if (viVals.some((v) => v.includes("[VI — review]"))) {
    gates.push("⚠ VI partially untranslated — some values still [VI — review].");
  }
  if ((research.photos?.coverage?.downloaded ?? 0) === 0) {
    gates.push("⚠ gallery empty — no photos downloaded. Run download-photos.mjs on a connected machine, or use --from-dropin.");
  }
  if (/googleusercontent\.com|ggpht/.test(JSON.stringify(research))) {
    gates.push("⚠ hot-linked Google photo URL detected — download to local files (URLs rotate), don't reference googleusercontent directly.");
  }
  checklist += `## Completeness gates\n\n`;
  checklist += gates.length ? gates.map((g) => `- ${g}`).join("\n") + "\n\n" : "- ✓ no completeness gaps detected\n\n";

  checklist += `## Template fields\n\n| Status | Field | Value | Source |\n| --- | --- | --- | --- |\n`;
  for (const r of rows) {
    checklist += `| ${statusIcon(r.status)} | ${r.label} (\`${r.path}\`) | ${String(r.value).replace(/\|/g, "\\|")} | ${r.source} |\n`;
  }

  let missingMd = `# Missing / owner-supplied fields\n\n`;
  if (!missing.length) {
    missingMd += `All required fields are present or drafted. Confirm drafted VI translations before apply.\n`;
  } else {
    for (const m of missing) {
      missingMd += `- **${m.label}** (\`${m.path}\`) — ${m.hint}\n`;
    }
  }

  fs.writeFileSync(path.join(runDir, "CHECKLIST.md"), checklist, "utf8");
  fs.writeFileSync(path.join(runDir, "MISSING.md"), missingMd, "utf8");

  console.log(`CHECKLIST.md + MISSING.md written (${missing.length} gaps)`);
  if (errors.length) process.exit(1);
}

main().catch((e) => {
  console.error(e.message || e);
  process.exit(1);
});
