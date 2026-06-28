#!/usr/bin/env node
"use strict";
/**
 * extract-website.mjs — Phase 3: fetch restaurant website → email, socials, about snippet
 * Usage: RESEARCH_RUN_DIR=... node extract-website.mjs
 */
import fs from "fs";
import path from "path";
import { readJsonStrict, writeJson } from "./lib/io.mjs";

const SOCIAL = [
  { key: "facebook", rx: /https?:\/\/(www\.)?facebook\.com\/[^\s"'<>]+/gi },
  { key: "instagram", rx: /https?:\/\/(www\.)?instagram\.com\/[^\s"'<>]+/gi },
  { key: "tripadvisor", rx: /https?:\/\/(www\.)?tripadvisor\.[^\s"'<>]+/gi },
  { key: "yelp", rx: /https?:\/\/(www\.)?yelp\.[^\s"'<>]+/gi },
];

function extractEmails(html) {
  const found = new Set();
  for (const m of html.matchAll(/mailto:([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/gi)) {
    found.add(m[1].toLowerCase());
  }
  for (const m of html.matchAll(/([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/g)) {
    const e = m[1].toLowerCase();
    if (!/example|wixpress|sentry|webpack/.test(e)) found.add(e);
  }
  return [...found];
}

function extractSocials(html) {
  const sameAs = [];
  for (const { rx } of SOCIAL) {
    const m = html.match(rx);
    if (m) sameAs.push(m[0].replace(/&amp;/g, "&"));
  }
  return [...new Set(sameAs)];
}

function extractAbout(html) {
  const stripped = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const aboutMatch = stripped.match(/(?:about us|our story|who we are)[^.]{0,40}\.([^.]{40,400}\.)/i);
  if (aboutMatch) return aboutMatch[1].trim();
  return stripped.slice(0, 500);
}

async function main() {
  const runDir = process.env.RESEARCH_RUN_DIR;
  if (!runDir) throw new Error("Set RESEARCH_RUN_DIR");

  let place = {};
  try {
    place = readJsonStrict(path.join(runDir, "raw", "place.json"));
  } catch {
    console.warn("No place.json — skipping website extraction");
    return;
  }

  const website = (place.website || "").trim();
  if (!website || !/^https?:\/\//i.test(website)) {
    writeJson(path.join(runDir, "raw", "website.json"), { skipped: true, reason: "no website URL" });
    return;
  }

  console.log("Fetching website:", website);
  const res = await fetch(website, {
    headers: { "User-Agent": "Mozilla/5.0 (compatible; VietbuilderResearcher/1.0)" },
    redirect: "follow",
  });
  const html = await res.text();

  const emails = extractEmails(html);
  const sameAs = extractSocials(html);
  const about = extractAbout(html);

  writeJson(path.join(runDir, "raw", "website.json"), {
    url: website,
    status: res.status,
    emails,
    sameAs,
    aboutSnippet: about,
    retrievedAt: new Date().toISOString(),
  });

  console.log(`Website OK: emails=${emails.length}, socials=${sameAs.length}`);
}

main().catch((e) => {
  console.error("extract-website failed:", e.message || e);
  process.exit(1);
});
