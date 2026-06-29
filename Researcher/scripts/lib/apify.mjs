"use strict";

const ACTOR = "compass~crawler-google-places";
const SYNC_URL = `https://api.apify.com/v2/acts/${ACTOR}/run-sync-get-dataset-items`;

/**
 * Run Apify Google Maps Scraper synchronously for one place URL.
 * Returns the first dataset item or throws.
 */
export async function runApifyPlace(placeUrl, token, opts = {}) {
  if (!token) throw new Error("APIFY_TOKEN is not set");
  const body = {
    startUrls: [{ url: placeUrl }],
    maxImages: opts.maxImages ?? 9999,
    scrapeImageAuthors: true,
    maxReviews: opts.maxReviews ?? 10,
    language: opts.language ?? "en",
    scrapePlaceDetailPage: true,
    includeWebResults: false,
    maximumLeadsEnrichmentRecords: 0,
  };

  const res = await fetch(`${SYNC_URL}?token=${encodeURIComponent(token)}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(body),
  });

  const text = await res.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error(`Apify returned non-JSON (${res.status}): ${text.slice(0, 300)}`);
  }

  if (!res.ok) {
    const msg = data?.error?.message || data?.message || text.slice(0, 300);
    throw new Error(`Apify error ${res.status}: ${msg}`);
  }

  if (!Array.isArray(data) || !data.length) {
    throw new Error("Apify returned an empty dataset — check the Maps URL resolves to a place.");
  }
  return data[0];
}

/** Normalise Apify place item → internal place.json shape. */
export function normaliseApifyPlace(item) {
  const loc = item.location || {};
  const lat = loc.lat ?? item.lat ?? item.latitude;
  const lng = loc.lng ?? item.lng ?? item.longitude;
  const cats = item.categories || item.categoryName || [];
  const cuisine = Array.isArray(cats) ? cats : [cats].filter(Boolean);

  return {
    name: item.title || item.name || "",
    category: cuisine[0] || "",
    categories: cuisine,
    address: item.address || item.street || "",
    phone: item.phone || item.phoneUnformatted || "",
    website: item.website || item.url || "",
    hours: normaliseHours(item.openingHours || item.openingHoursSpecification || item.hours),
    priceLevel: item.priceLevel ?? item.price,
    rating: item.totalScore ?? item.rating ?? item.stars,
    reviewCount: item.reviewsCount ?? item.reviewCount ?? item.userRatingsTotal,
    geo: lat != null && lng != null ? { lat: Number(lat), lng: Number(lng) } : null,
    claimed:
      item.claimThisBusiness === false ? true
      : item.claimThisBusiness === true ? false
      : !!item.owner,
    photoCount: item.imagesCount ?? item.imageCount ?? null,
    mapsUrl: item.url || item.placeUrl || "",
    source: "apify",
  };
}

// Never fabricate hours — map best-effort, else return [] / raw so verify flags them.
function normaliseHours(raw) {
  if (!raw) return [];
  if (Array.isArray(raw) && raw[0]?.days) return raw; // already our shape
  if (Array.isArray(raw) && (raw[0]?.day || raw[0]?.hours)) {
    const mapped = raw.map(mapApifyDay).filter(Boolean);
    return mapped.length ? mapped : raw.map((d) => ({ day: d.day, raw: d.hours }));
  }
  if (typeof raw === "string") return [{ raw }]; // keep raw, no fake times
  return []; // unknown → MISSING, not invented
}

function mapApifyDay(d) {
  const m = String(d.hours || "").match(
    /(\d{1,2})(?::(\d{2}))?\s*([AP]M)?\s*[–-]\s*(\d{1,2})(?::(\d{2}))?\s*([AP]M)?/i
  );
  if (!m) return null;
  const to24 = (h, mm, ap) => {
    h = +h;
    if (/pm/i.test(ap || "") && h < 12) h += 12;
    if (/am/i.test(ap || "") && h === 12) h = 0;
    return `${String(h).padStart(2, "0")}:${mm || "00"}`;
  };
  return { days: [d.day?.slice(0, 3)], opens: to24(m[1], m[2], m[3]), closes: to24(m[4], m[5], m[6]) };
}

/**
 * Normalise Apify images → photo-urls.json entries.
 * Owner detection is intentionally STRICT: only explicit owner attribution (or an
 * "owner"-labelled tab) counts. Menu/Food/Vibe tabs contain user photos too, so they
 * are NOT treated as owner. Owner tagging is a best-effort hint for licensing.
 */
export function normaliseApifyPhotos(item) {
  const out = [];
  const images = item.imageUrls || item.images || [];

  for (const img of images) {
    const url = typeof img === "string" ? img : img.url || img.imageUrl || img.src || "";
    if (!url) continue;
    const tab = typeof img === "string" ? "All" : img.category || img.tab || img.label || "All";
    const author = typeof img === "string" ? null : img.author || img.authorName || null;
    const owner =
      (typeof img === "object" && (img.source === "owner" || img.isOwner === true)) ||
      String(tab).toLowerCase().includes("owner") ||
      (author != null && /owner|the business/i.test(String(author)));
    out.push({ id: (typeof img === "object" && img.id) || "", url, tab, source: owner ? "owner" : "user", author });
  }
  return out;
}

/** Normalise Apify reviews → reviews.json shape. */
export function normaliseApifyReviews(item) {
  const reviews = item.reviews || item.reviewsList || [];
  return reviews.slice(0, 10).map((r, i) => ({
    stars: r.stars || r.rating || r.score || 5,
    name: r.name || r.authorName || r.reviewer || `Guest ${i + 1}`,
    text: { en: r.text || r.reviewText || r.comment || "" },
    url: r.reviewUrl || r.url || "",
    source: "Google",
    publishedAt: r.publishedAt || r.date || null,
    source_kind: "apify",
  }));
}
