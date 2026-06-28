#!/usr/bin/env node
"use strict";
/**
 * apify-place.mjs — Phase 1+2A: Apify Google Maps Scraper → place.json, photo-urls.json, reviews.json
 * Usage: RESEARCH_RUN_DIR=... node apify-place.mjs
 * Requires APIFY_TOKEN in env or Researcher/.env
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { loadEnv, writeJson, readJsonStrict } from "./lib/io.mjs";
import { dedupePhotos } from "./lib/url.mjs";
import {
  runApifyPlace,
  normaliseApifyPlace,
  normaliseApifyPhotos,
  normaliseApifyReviews,
} from "./lib/apify.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function main() {
  loadEnv();
  const runDir = process.env.RESEARCH_RUN_DIR;
  if (!runDir) throw new Error("Set RESEARCH_RUN_DIR to the run folder");

  const resolved = readJsonStrict(path.join(runDir, "raw", "resolved.json"));
  const token = process.env.APIFY_TOKEN;
  if (!token) throw new Error("APIFY_TOKEN is not set — copy Researcher/.env.example → Researcher/.env");

  console.log("Calling Apify for:", resolved.placeUrl);
  const item = await runApifyPlace(resolved.placeUrl, token);

  const place = normaliseApifyPlace(item);
  place.mapsUrl = place.mapsUrl || resolved.placeUrl;
  writeJson(path.join(runDir, "raw", "place.json"), place);

  const photos = dedupePhotos(normaliseApifyPhotos(item));
  writeJson(path.join(runDir, "raw", "photo-urls.json"), photos);

  const reviews = normaliseApifyReviews(item);
  writeJson(path.join(runDir, "raw", "reviews.json"), reviews);

  console.log(
    `Apify OK: place="${place.name}", photos=${photos.length}, reviews=${reviews.length}, owner=${photos.filter((p) => p.source === "owner").length}`
  );
}

main().catch((e) => {
  console.error("apify-place failed:", e.message || e);
  process.exit(1);
});
