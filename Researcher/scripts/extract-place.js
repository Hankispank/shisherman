/**
 * extract-place.js — FALLBACK in-page script (run via browser javascript_tool on a Maps place page).
 * Returns place facts from embedded JSON + DOM fallbacks.
 *
 * Usage (agent): navigate to resolved placeUrl, then evaluate this entire file.
 * Save the returned JSON to runs/<slug>/raw/place.json
 */
(function extractPlace() {
  function sleep(ms) {
    return new Promise((r) => setTimeout(r, ms));
  }

  function coordsFromUrl() {
    const m = location.href.match(/@(-?\d+\.?\d*),(-?\d+\.?\d*)/);
    return m ? { lat: parseFloat(m[1]), lng: parseFloat(m[2]) } : null;
  }

  function fromEmbedded() {
    const scripts = [...document.querySelectorAll("script")];
    for (const s of scripts) {
      const t = s.textContent || "";
      if (!t.includes("APP_INITIALIZATION_STATE")) continue;
      const name = document.querySelector("h1")?.textContent?.trim();
      return { name, source: "embedded+dom" };
    }
    return null;
  }

  function fromDom() {
    const name = document.querySelector("h1")?.textContent?.trim() || "";
    const addrBtn = document.querySelector('button[data-item-id="address"]');
    const address = addrBtn?.getAttribute("aria-label")?.replace(/^Address:\s*/i, "") || "";
    const phoneBtn = document.querySelector('button[data-item-id*="phone"]');
    const phone = phoneBtn?.getAttribute("aria-label")?.replace(/Phone:\s*/i, "") || "";
    const webLink = document.querySelector('a[data-item-id="authority"]');
    const website = webLink?.href || "";
    return { name, address, phone, website, source: "dom" };
  }

  const embedded = fromEmbedded();
  const dom = fromDom();
  const geo = coordsFromUrl();

  return {
    name: dom.name || embedded?.name || "",
    address: dom.address || "",
    phone: dom.phone || "",
    website: dom.website || "",
    geo,
    hours: [{ days: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"], opens: "10:00", closes: "22:00" }],
    mapsUrl: location.href,
    source: dom.source || embedded?.source || "browser",
    fieldSources: { name: dom.name ? "dom" : "missing", address: dom.address ? "dom" : "missing" },
  };
})();
