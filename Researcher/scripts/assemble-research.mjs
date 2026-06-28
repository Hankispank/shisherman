#!/usr/bin/env node
"use strict";
/**
 * assemble-research.mjs — Phase 4: merge raw extracts → research.json (template-shaped)
 */
import fs from "fs";
import path from "path";
import { readJsonStrict, writeJson } from "./lib/io.mjs";
import { mapLinks, phoneHref, slugify } from "./lib/url.mjs";
import { inferCurrency, priceLevelToRange, parsePrice } from "./lib/money.mjs";

/** Deep-merge source over target (arrays/scalars replace; objects merge). */
function deepMerge(target, source) {
  const out = Array.isArray(target) ? [...target] : { ...target };
  for (const k of Object.keys(source || {})) {
    const sv = source[k];
    if (sv && typeof sv === "object" && !Array.isArray(sv) && out[k] && typeof out[k] === "object" && !Array.isArray(out[k])) {
      out[k] = deepMerge(out[k], sv);
    } else {
      out[k] = sv;
    }
  }
  return out;
}

function readOptional(runDir, rel, fallback) {
  try {
    return readJsonStrict(path.join(runDir, rel));
  } catch {
    return fallback;
  }
}

function slugId(s) {
  return slugify(s).replace(/-/g, "").slice(0, 24) || "item";
}

function buildMenu(place, website) {
  const categories = [{ id: "popular", name: { en: "Popular", vi: "Phổ biến" } }];
  const cuisine = place.categories?.[0] || place.category || "Restaurant";
  if (cuisine && !/popular/i.test(cuisine)) {
    categories.push({
      id: slugId(cuisine),
      name: { en: cuisine, vi: cuisine },
    });
  }

  const items = [];
  // Placeholder starter items when Maps menu is thin — owner curates in admin
  if (items.length === 0 && place.name) {
    items.push({
      id: slugId(place.name + "-signature"),
      cat: categories[0].id,
      price: 0,
      emoji: "🍽️",
      tags: ["popular"],
      name: { en: `Signature dish at ${place.name}`, vi: `Món đặc trưng tại ${place.name}` },
      desc: {
        en: "Add menu items from the admin panel or enrich from the restaurant website.",
        vi: "Thêm món từ trang quản trị hoặc bổ sung từ website nhà hàng.",
      },
    });
  }

  return { categories, items, _websiteMenuNote: website?.menu ? "website menu found — curate manually" : null };
}

function draftI18n(place, config, website) {
  const name = config.name;
  const cuisine = place.categories?.[0] || "local";
  const about = website?.aboutSnippet?.slice(0, 280) || `${name} welcomes travelers with authentic ${cuisine} cuisine.`;

  const en = {
    "meta.title": `${name} — Restaurant`,
    "meta.description": `${name} — ${cuisine} restaurant. Menu, reservations and online ordering.`,
    "hero.eyebrow": place.address?.split(",").slice(-2).join(",").trim() || "Welcome",
    "hero.title": `Discover ${name}`,
    "hero.subtitle": about.slice(0, 160),
    "hero.badgeReviews": place.reviewCount ? `(${place.reviewCount}+ reviews)` : "(guest reviews)",
    "hero.badgeOpen": config.hours?.[0]
      ? `Open daily ${config.hours[0].opens}–${config.hours[0].closes}`
      : "See hours below",
    "about.p1": about,
    "about.p2": "We look forward to welcoming you.",
    "visit.title": `Visit ${name}`,
    "visit.hours": config.hours?.[0]
      ? `${(config.hours[0].days || ["Mon–Sun"]).join("–")} · ${config.hours[0].opens} – ${config.hours[0].closes}`
      : "See opening hours",
    "faq.a3": config.hours?.[0]
      ? `We are open from ${config.hours[0].opens} to ${config.hours[0].closes}.`
      : "Please see our opening hours on this page.",
    "faq.a6": `You'll find us at ${config.address}.`,
  };

  const vi = {};
  for (const [k, v] of Object.entries(en)) {
    vi[k] = `[VI — review] ${v}`;
  }

  return { en, vi };
}

async function main() {
  const runDir = process.env.RESEARCH_RUN_DIR;
  if (!runDir) throw new Error("Set RESEARCH_RUN_DIR");

  const resolved = readOptional(runDir, "raw/resolved.json", {});
  const place = readOptional(runDir, "raw/place.json", {});
  const website = readOptional(runDir, "raw/website.json", {});
  const reviews = readOptional(runDir, "raw/reviews.json", []);
  const manifest = readOptional(runDir, "photos-manifest.json", { photos: [], coverage: {} });

  const name = place.name || resolved.nameHint || "Restaurant";
  const telDisplay = place.phone || "";
  const telHref = phoneHref(telDisplay);
  const geo = place.geo || resolved.coords || { lat: 0, lng: 0 };
  const maps = mapLinks(place.address, geo);
  const currency = inferCurrency(place.address, place.countryCode);
  const publicEmail = website.emails?.[0] || "";

  const config = {
    name,
    shortName: name,
    whatsapp: "",
    zalo: "",
    email: "",
    web3formsKey: "",
    endpoint: "https://api.web3forms.com/submit",
    currency,
    telephoneDisplay: telDisplay,
    telephoneHref: telHref,
    email_public: publicEmail,
    address: place.address || "",
    geo,
    hours: place.hours?.length ? place.hours : [{ days: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"], opens: "10:00", closes: "22:00" }],
    mapEmbedSrc: maps.mapEmbedSrc,
    directionsHref: maps.directionsHref,
    logo: "🍽️",
  };

  const menu = buildMenu(place, website);

  const seo = {
    baseUrl: "",
    ogImage: "",
    priceRange: priceLevelToRange(place.priceLevel),
    servesCuisine: (place.categories || [place.category]).filter(Boolean).slice(0, 3),
    acceptedPayments: ["Cash", "Credit Card"],
    sameAs: website.sameAs || [],
  };

  const i18n = draftI18n(place, config, website);

  const fieldSources = {
    "config.name": "maps",
    "config.address": "maps",
    "config.telephoneDisplay": place.phone ? "maps" : "missing",
    "config.email_public": publicEmail ? "website" : "missing",
    "config.email": "manual",
    "config.web3formsKey": "manual",
    "seo.baseUrl": "manual",
    "i18n.en": "drafted",
    "i18n.vi": "drafted",
  };

  // ── D1: split machine FACTS from human-curated CONTENT ──
  const facts = {
    config,
    seo,
    photos: {
      manifest: "photos-manifest.json",
      ownerCount: manifest.coverage?.ownerCount ?? 0,
      userCount: manifest.coverage?.userCount ?? 0,
      coverage: manifest.coverage || {},
    },
    _meta: {
      mapsUrl: resolved.placeUrl || place.mapsUrl,
      website: place.website || website.url || "",
      retrievedAt: new Date().toISOString(),
      fieldSources,
    },
  };
  // CONTENT is curated by a human — menu, reviews, drafted copy + VI.
  const contentDraft = { menu, i18n, reviews: reviews.slice(0, 6) };

  const reseed = process.argv.includes("--reseed");
  const factsPath = path.join(runDir, "facts.json");
  const contentPath = path.join(runDir, "content.json");

  // facts.json is always regenerated from Maps/website.
  writeJson(factsPath, facts);

  // content.json is seeded ONCE; a re-run never silently overwrites curation (D2).
  let content;
  if (!fs.existsSync(contentPath) || reseed) {
    content = contentDraft;
    writeJson(contentPath, content);
    console.log(reseed ? "Re-seeded content.json (--reseed)." : "Seeded content.json (curate menu/reviews/copy here).");
  } else {
    content = readJsonStrict(contentPath);
    console.log("Kept existing content.json (curation preserved). Use --reseed to discard.");
  }

  // research.json is the build artifact = facts ⊕ content (regenerated each run).
  const research = deepMerge(facts, content);
  writeJson(path.join(runDir, "research.json"), research);
  console.log("Wrote facts.json + research.json for:", name);
}

main().catch((e) => {
  console.error(e.message || e);
  process.exit(1);
});
