/*
 * ============================================================
 *  EDITABLE FILE — site configuration (SINGLE SOURCE OF TRUTH)
 * ------------------------------------------------------------
 *  This object owns EVERY business fact. The site, the SEO
 *  structured data, the Visit/footer/title, the map links, and
 *  the order-ID prefix are all filled FROM here at build/serve
 *  time — so this is the one file to edit for facts.
 *  Keep the field names exactly as they are; change the values.
 *  See TEMPLATE.md and docs/NEW_SITE_CHECKLIST.md.
 * ============================================================
 */
window.SITE_CONFIG = {
  name: "Shisherman",

  shortName: "Shisherman",

  whatsapp: "84901234567",

  zalo: "84901234567",

  email: "orders@shisherman.vn",

  web3formsKey: "00000000-0000-4000-8000-000000000001",
  endpoint: "https://api.web3forms.com/submit",

  currency: {
    code: "VND",
    symbol: "₫",
    position: "after",
    decimals: 0,
  },

  telephoneDisplay: "+84 901 234 567",
  telephoneHref:    "84901234567",
  email_public:     "hello@shisherman.vn",
  address:          "45 Nguyễn Cơ Thạch, Thủ Đức, Ho Chi Minh City, Vietnam",
  geo:              { lat: 10.7769, lng: 106.7297 },
  hours: [{ days: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"], opens: "11:00", closes: "23:00" }],
  mapEmbedSrc:      "https://www.google.com/maps?q=Nguyen+Co+Thach+Ho+Chi+Minh&output=embed",
  directionsHref:   "https://www.google.com/maps/search/?api=1&query=Nguyen+Co+Thach+Ho+Chi+Minh",
  logo:             "🐟",
};
