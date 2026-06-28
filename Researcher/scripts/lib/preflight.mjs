"use strict";
/**
 * preflight.mjs — name the problem BEFORE any work (Part A2).
 * Checks network egress and (optionally) the Apify token, returning a list of
 * { name, ok, hint } so run-research can print a table and, in --strict, exit
 * with the hint instead of silently degrading.
 */
export async function preflight({ needApify }) {
  const checks = [];

  const net = await fetch("https://api.apify.com/v2/", { method: "GET" })
    .then((r) => r.ok || r.status < 500)
    .catch(() => false);
  checks.push({
    name: "network-egress",
    ok: net,
    hint: "No outbound network. Apify + photo downloads need internet — run on a connected machine, or use the photos drop-in (download-photos.mjs --from-dropin).",
  });

  if (needApify) {
    checks.push({
      name: "apify-token",
      ok: !!process.env.APIFY_TOKEN,
      hint: "APIFY_TOKEN not loaded. Check Researcher/.env (must be LF, not CRLF) — see plan Part A1.",
    });
  }

  return checks;
}

export function netOk(checks) {
  const c = checks.find((x) => x.name === "network-egress");
  return !!(c && c.ok);
}

/** Print a compact preflight table. */
export function printChecks(checks) {
  console.log("\nPreflight:");
  for (const c of checks) {
    console.log(`  ${c.ok ? "✓" : "✗"} ${c.name}${c.ok ? "" : "  — " + c.hint}`);
  }
}

/** The supported environment row (Part C3) for the current preflight state. */
export function environmentRow(checks, hasApify) {
  const net = netOk(checks);
  if (net && hasApify) return "Dev machine w/ internet + Apify → npm run research (default)";
  if (net && !hasApify) return "Internet, no Apify → --source=browser (Node download)";
  return "Network-isolated → curate facts/menu/SEO here; do photo DOWNLOAD on a connected machine or use --from-dropin";
}
