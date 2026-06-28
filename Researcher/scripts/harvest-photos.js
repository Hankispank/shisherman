/**
 * harvest-photos.js — FALLBACK in-page script (Chrome javascript_tool on Maps Photos tab).
 * Scrolls the photo grid until stable, collects full-res URLs, tags owner vs user by tab.
 *
 * Agent workflow:
 * 1. Open place → Photos → each tab ("By owner", "Menu", …)
 * 2. Run: harvestPhotos("By owner", "owner") then harvestPhotos("All", "user")
 * 3. Merge arrays → save as raw/photo-urls.json
 *
 * If CAPTCHA appears, halt and note in CHECKLIST — switch to Apify.
 */
async function harvestPhotos(tabLabel, source) {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  if (/unusual traffic|captcha|verify/i.test(document.body?.innerText || "")) {
    return { blocked: true, message: "CAPTCHA detected — solve in browser or use Apify path", photos: [] };
  }

  const grid =
    document.querySelector('[role="main"] [aria-label*="Photos"]')?.parentElement ||
    document.querySelector('[role="main"]') ||
    document.scrollingElement;

  let last = -1;
  let stable = 0;
  const MAX = 200;

  for (let i = 0; i < MAX && stable < 3; i++) {
    grid.scrollTop = grid.scrollHeight;
    await sleep(700 + Math.random() * 400);
    const n = grid.querySelectorAll('a[href*="/photos"], button img, img[src*="googleusercontent"], [style*="googleusercontent"]').length;
    if (n === last) stable++;
    else {
      stable = 0;
      last = n;
    }
  }

  const urls = new Map();
  const nodes = grid.querySelectorAll('img, [style*="googleusercontent"]');
  for (const el of nodes) {
    let u = el.src || "";
    if (!u && el.style?.backgroundImage) {
      const m = el.style.backgroundImage.match(/url\("?(.*?)"?\)/);
      u = m ? m[1] : "";
    }
    if (!u || !/googleusercontent|ggpht/i.test(u)) continue;
    u = u.replace(/=w\d+-h\d+[^&]*/gi, "=s0").replace(/=s\d+[^&]*/gi, "=s0");
    const id = u.split("=")[0].split("/").pop();
    urls.set(id, { id, url: u, tab: tabLabel, source: source || "user" });
  }

  return { blocked: false, photos: [...urls.values()], tab: tabLabel, count: urls.size };
}

// Export for agent: await harvestPhotos("By owner", "owner")
