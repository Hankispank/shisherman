"use strict";

const COUNTRY_CURRENCY = {
  VN: { code: "VND", symbol: "₫", position: "after", decimals: 0 },
  US: { code: "USD", symbol: "$", position: "before", decimals: 2 },
  GB: { code: "GBP", symbol: "£", position: "before", decimals: 2 },
  EU: { code: "EUR", symbol: "€", position: "before", decimals: 2 },
  TH: { code: "THB", symbol: "฿", position: "before", decimals: 0 },
  JP: { code: "JPY", symbol: "¥", position: "before", decimals: 0 },
};

/** Infer currency from address country hint or ISO code. */
export function inferCurrency(address, countryCode) {
  const cc = (countryCode || "").toUpperCase();
  if (cc && COUNTRY_CURRENCY[cc]) return { ...COUNTRY_CURRENCY[cc] };
  const a = (address || "").toLowerCase();
  if (/vietnam|việt nam|hội an|hanoi|saigon|ho chi minh/.test(a)) return { ...COUNTRY_CURRENCY.VN };
  if (/united states|usa|\bus\b/.test(a)) return { ...COUNTRY_CURRENCY.US };
  if (/united kingdom|\buk\b|london/.test(a)) return { ...COUNTRY_CURRENCY.GB };
  if (/thailand|bangkok/.test(a)) return { ...COUNTRY_CURRENCY.TH };
  if (/japan|tokyo|osaka/.test(a)) return { ...COUNTRY_CURRENCY.JP };
  return { code: "USD", symbol: "$", position: "before", decimals: 2 };
}

/** Maps price level (1–4) or string to SEO priceRange. */
export function priceLevelToRange(level) {
  if (level == null || level === "") return "$$";
  const n = typeof level === "number" ? level : parseInt(String(level), 10);
  if (n <= 1) return "$";
  if (n === 2) return "$$";
  if (n === 3) return "$$$";
  if (n >= 4) return "$$$$";
  const s = String(level).toLowerCase();
  if (s.includes("inexpensive") || s.includes("cheap")) return "$";
  if (s.includes("moderate")) return "$$";
  if (s.includes("expensive") && !s.includes("very")) return "$$$";
  if (s.includes("very")) return "$$$$";
  return "$$";
}

/** Parse a price string like "65,000 ₫" or "$12.50" to number. */
export function parsePrice(raw) {
  if (typeof raw === "number" && !Number.isNaN(raw)) return raw;
  const s = String(raw || "").replace(/[^\d.,]/g, "").replace(/,/g, "");
  const n = parseFloat(s);
  return Number.isNaN(n) ? 0 : n;
}
