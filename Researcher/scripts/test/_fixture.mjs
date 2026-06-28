"use strict";
/** Shared test fixtures: build a throwaway TEMPLATE_ROOT + a research run dir. */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const REPO = path.resolve(__dirname, "..", "..", "..");

export function makeTemplateRoot(dir) {
  fs.mkdirSync(dir, { recursive: true });
  for (const d of ["js", "admin", "css", "netlify", "scripts"]) {
    fs.cpSync(path.join(REPO, d), path.join(dir, d), { recursive: true });
  }
  fs.copyFileSync(path.join(REPO, "index.html"), path.join(dir, "index.html"));
  fs.copyFileSync(path.join(REPO, "package.json"), path.join(dir, "package.json"));
  return dir;
}

export function baseResearch() {
  return {
    config: {
      name: "Pho Test House", shortName: "Pho Test House",
      whatsapp: "", zalo: "", email: "", web3formsKey: "",
      endpoint: "https://api.web3forms.com/submit",
      currency: { code: "VND", symbol: "₫", position: "after", decimals: 0 },
      telephoneDisplay: "+1 555 0100", telephoneHref: "15550100", email_public: "",
      address: "1 Test Road, District 1, Hanoi", geo: { lat: 21.0285, lng: 105.8542 },
      hours: [{ days: ["Mon", "Tue", "Wed", "Thu", "Fri"], opens: "09:00", closes: "21:00" }, { days: ["Sat", "Sun"], opens: "10:00", closes: "22:00" }],
      mapEmbedSrc: "https://www.google.com/maps?q=Hanoi&output=embed",
      directionsHref: "https://www.google.com/maps/search/?api=1&query=Hanoi", logo: "🍜",
    },
    seo: { baseUrl: "", ogImage: "", priceRange: "$$", servesCuisine: ["Vietnamese"], acceptedPayments: ["Cash"], sameAs: [] },
    i18n: {
      en: { "meta.title": "Pho Test House — Hanoi", "meta.description": "Fresh Vietnamese food in Hanoi.", "hero.eyebrow": "Hanoi", "hero.title": "Welcome to Pho Test House", "about.p1": "Pho Test House opened recently.", "visit.title": "Visit Pho Test House", "faq.a6": "Find us at 1 Test Road, Hanoi." },
      vi: { "meta.title": "Phở Test House — Hà Nội", "meta.description": "Món Việt tươi ngon tại Hà Nội.", "hero.eyebrow": "Hà Nội", "hero.title": "Chào mừng đến Phở Test House", "about.p1": "Phở Test House mới khai trương.", "visit.title": "Ghé thăm Phở Test House", "faq.a6": "Tìm chúng tôi tại 1 Test Road, Hà Nội." },
    },
    menu: {
      categories: [{ id: "popular", name: { en: "Popular", vi: "Phổ biến" } }],
      items: [
        { id: "pho-test", cat: "popular", price: 50000, tags: ["popular"], name: { en: "Pho Test Bowl", vi: "Tô Phở Test" }, desc: { en: "Noodle soup.", vi: "Phở." } },
        { id: "roll", cat: "popular", price: 30000, tags: [], name: { en: "Spring Roll", vi: "Gỏi Cuốn" }, desc: { en: "Fresh rolls.", vi: "Cuốn tươi." } },
      ],
    },
    reviews: [{ stars: 5, name: "Anna", text: { en: "Lovely!", vi: "Tuyệt!" } }],
    photos: { manifest: "photos-manifest.json", ownerCount: 2, userCount: 0, coverage: { downloaded: 2 } },
    _meta: { mapsUrl: "https://maps.google.com/test", website: "", retrievedAt: new Date().toISOString(), fieldSources: { "i18n.en": "drafted", "i18n.vi": "drafted" } },
  };
}

/** Run dir with research.json + 2 owner photos. */
export function makeRunWithPhotos(dir, research = baseResearch()) {
  fs.mkdirSync(path.join(dir, "photos"), { recursive: true });
  const jpg = Buffer.from([0xff, 0xd8, 0xff, 0xd9]);
  for (const n of ["owner-001.jpg", "owner-002.jpg"]) fs.writeFileSync(path.join(dir, "photos", n), jpg);
  fs.writeFileSync(path.join(dir, "photos-manifest.json"), JSON.stringify({
    photos: [
      { id: "o1", category: "By owner", source: "owner", localPath: "photos/owner-001.jpg", originalUrl: "http://x/o1", bytes: 4 },
      { id: "o2", category: "By owner", source: "owner", localPath: "photos/owner-002.jpg", originalUrl: "http://x/o2", bytes: 4 },
    ], coverage: { downloaded: 2, ownerCount: 2, userCount: 0 },
  }, null, 2));
  fs.writeFileSync(path.join(dir, "research.json"), JSON.stringify(research, null, 2));
  return dir;
}

export function loadGlobals(rootDir, files) {
  const noop = () => {};
  const doc = { addEventListener: noop, documentElement: {}, title: "", querySelector: () => null, querySelectorAll: () => [], getElementById: () => null, createElement: () => ({ setAttribute: noop, appendChild: noop, style: {}, classList: { add: noop, remove: noop, toggle: noop } }), head: { querySelector: () => null, appendChild: noop }, body: {} };
  const win = { localStorage: { getItem: () => null, setItem: noop }, navigator: { language: "en" }, document: doc, location: { origin: "", pathname: "/", href: "" } };
  win.window = win;
  for (const f of files) {
    const code = fs.readFileSync(path.join(rootDir, "js", f), "utf8");
    new Function("window", "localStorage", "navigator", "document", "console", code)(win, win.localStorage, win.navigator, win.document, console);
  }
  return win;
}
