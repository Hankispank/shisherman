"use strict";

/** Normalise Google Maps photo URLs to full resolution (=s0). */
export function fullResPhotoUrl(url) {
  if (!url || typeof url !== "string") return url;
  let u = url.trim();
  if (!/googleusercontent|ggpht/i.test(u)) return u;
  u = u.replace(/=w\d+-h\d+[^&]*/gi, "=s0");
  u = u.replace(/=s\d+(-c|-k|-no)?[^&]*/gi, "=s0");
  if (!/=s0/.test(u) && u.includes("=")) u = u.replace(/=.*$/, "=s0");
  else if (!u.includes("=")) u += "=s0";
  return u;
}

/** Dedupe key from a googleusercontent URL path segment. */
export function photoIdFromUrl(url) {
  if (!url) return "";
  const base = url.split("=")[0];
  const seg = base.split("/").pop() || base;
  return seg.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64) || seg;
}

/** Slug for run folder from place name. */
export function slugify(name) {
  return (name || "restaurant")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48) || "restaurant";
}

/** Parse @lat,lng from Maps URL. */
export function coordsFromUrl(url) {
  const m = url.match(/@(-?\d+\.?\d*),(-?\d+\.?\d*)/);
  return m ? { lat: parseFloat(m[1]), lng: parseFloat(m[2]) } : null;
}

/** Digits-only phone for tel:/wa.me hrefs. */
export function phoneHref(display) {
  return (display || "").replace(/\D/g, "");
}

/** Build map embed + directions URLs from address/geo. */
export function mapLinks(address, geo) {
  const q = encodeURIComponent(address || `${geo?.lat},${geo?.lng}`);
  return {
    mapEmbedSrc: `https://www.google.com/maps?q=${q}&output=embed`,
    directionsHref: `https://www.google.com/maps/search/?api=1&query=${q}`,
  };
}

export function dedupePhotos(list) {
  const seen = new Map();
  for (const p of list || []) {
    const id = p.id || photoIdFromUrl(p.url);
    if (!id || seen.has(id)) continue;
    seen.set(id, { ...p, id, url: fullResPhotoUrl(p.url) });
  }
  return [...seen.values()];
}
