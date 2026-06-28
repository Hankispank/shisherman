/*
 * ============================================================
 *  EDITABLE FILE — menu, gallery & review content
 * ------------------------------------------------------------
 *  Change the content freely, but keep the field NAMES and the
 *  object shape exactly as below. See TEMPLATE.md and
 *  docs/NEW_SITE_CHECKLIST.md.
 * ============================================================
 *
 * Menu, gallery and review content.
 * To add/edit a dish: copy a block, change the values.
 *   id     – unique short id (no spaces)
 *   cat    – category id (must match a category below)
 *   price  – number only (currency comes from config.js)
 *   tags   – small labels: "veg", "spicy", "popular", "new"
 *   emoji  – shown on the dish card
 *   name/desc – { en, vi } translations
 */
window.MENU_CATEGORIES = [
  { id: "popular", name: { en: "Popular", vi: "Phổ biến" } },
  { id: "starters", name: { en: "Starters", vi: "Khai vị" } },
  { id: "pho", name: { en: "Phở & Noodles", vi: "Phở & Mì" } },
  { id: "mains", name: { en: "Mains", vi: "Món chính" } },
  { id: "veg", name: { en: "Vegetarian", vi: "Món chay" } },
  { id: "drinks", name: { en: "Drinks", vi: "Đồ uống" } },
];

window.MENU_ITEMS = [
  {
    id: "pho-bo",
    cat: "pho",
    price: 65000,
    emoji: "🍜",
    tags: ["popular"],
    name: { en: "Phở Bò (Beef Noodle Soup)", vi: "Phở Bò" },
    desc: {
      en: "Slow-simmered beef broth, rice noodles, herbs and tender brisket.",
      vi: "Nước dùng bò ninh kỹ, bánh phở, rau thơm và thịt nạm mềm.",
    },
  },
  {
    id: "banh-mi",
    cat: "popular",
    price: 35000,
    emoji: "🥖",
    tags: ["popular"],
    name: { en: "Bánh Mì (Saigon Baguette)", vi: "Bánh Mì" },
    desc: {
      en: "Crispy baguette with pork, pâté, pickles, chili and coriander.",
      vi: "Bánh mì giòn với thịt, pa-tê, đồ chua, ớt và rau mùi.",
    },
  },
  {
    id: "goi-cuon",
    cat: "starters",
    price: 45000,
    emoji: "🌯",
    tags: ["veg", "popular"],
    name: { en: "Gỏi Cuốn (Fresh Spring Rolls)", vi: "Gỏi Cuốn" },
    desc: {
      en: "Rice paper rolls with shrimp, herbs and peanut dipping sauce.",
      vi: "Cuốn bánh tráng với tôm, rau thơm và nước chấm đậu phộng.",
    },
  },
  {
    id: "cha-gio",
    cat: "starters",
    price: 50000,
    emoji: "🍤",
    tags: [],
    name: { en: "Chả Giò (Crispy Spring Rolls)", vi: "Chả Giò" },
    desc: {
      en: "Golden fried rolls with pork and glass noodles.",
      vi: "Chả giò chiên giòn với thịt và miến.",
    },
  },
  {
    id: "com-tam",
    cat: "mains",
    price: 70000,
    emoji: "🍛",
    tags: ["popular"],
    name: { en: "Cơm Tấm (Grilled Pork Rice)", vi: "Cơm Tấm Sườn" },
    desc: {
      en: "Broken rice with lemongrass grilled pork chop and fried egg.",
      vi: "Cơm tấm với sườn nướng sả và trứng ốp la.",
    },
  },
  {
    id: "bun-cha",
    cat: "pho",
    price: 68000,
    emoji: "🥢",
    tags: ["spicy"],
    name: { en: "Bún Chả (Hanoi Grilled Pork)", vi: "Bún Chả Hà Nội" },
    desc: {
      en: "Grilled pork patties, rice vermicelli and dipping broth.",
      vi: "Chả nướng, bún và nước chấm chua ngọt.",
    },
  },
  {
    id: "ca-kho",
    cat: "mains",
    price: 95000,
    emoji: "🐟",
    tags: [],
    name: { en: "Cá Kho Tộ (Caramelized Fish)", vi: "Cá Kho Tộ" },
    desc: {
      en: "Catfish braised in clay pot with caramel and pepper.",
      vi: "Cá kho trong tộ với nước màu và tiêu.",
    },
  },
  {
    id: "rau-xao",
    cat: "veg",
    price: 55000,
    emoji: "🥬",
    tags: ["veg"],
    name: { en: "Rau Muống Xào Tỏi", vi: "Rau Muống Xào Tỏi" },
    desc: {
      en: "Water spinach stir-fried with garlic.",
      vi: "Rau muống xào tỏi thơm.",
    },
  },
  {
    id: "dau-hu",
    cat: "veg",
    price: 60000,
    emoji: "🍲",
    tags: ["veg", "new"],
    name: { en: "Đậu Hũ Sốt Cà (Tofu in Tomato)", vi: "Đậu Hũ Sốt Cà" },
    desc: {
      en: "Soft tofu simmered in fresh tomato sauce.",
      vi: "Đậu hũ non sốt cà chua tươi.",
    },
  },
  {
    id: "ca-phe",
    cat: "drinks",
    price: 30000,
    emoji: "☕",
    tags: ["popular"],
    name: { en: "Cà Phê Sữa Đá (Iced Coffee)", vi: "Cà Phê Sữa Đá" },
    desc: {
      en: "Strong Vietnamese coffee with sweet condensed milk.",
      vi: "Cà phê phin đậm đà với sữa đặc.",
    },
  },
  {
    id: "tra-da",
    cat: "drinks",
    price: 15000,
    emoji: "🧊",
    tags: ["veg"],
    name: { en: "Trà Đá (Iced Tea)", vi: "Trà Đá" },
    desc: { en: "Refreshing house iced tea.", vi: "Trà đá mát lạnh." },
  },
  {
    id: "sinh-to",
    cat: "drinks",
    price: 40000,
    emoji: "🥭",
    tags: ["veg", "new"],
    name: { en: "Sinh Tố Xoài (Mango Smoothie)", vi: "Sinh Tố Xoài" },
    desc: { en: "Fresh mango blended with ice.", vi: "Xoài tươi xay với đá." },
  },
];

window.GALLERY = [
  { emoji: "🍜", grad: "linear-gradient(135deg,#f6d365,#fda085)" },
  { emoji: "🏮", grad: "linear-gradient(135deg,#ff9a9e,#f6416c)" },
  { emoji: "🥢", grad: "linear-gradient(135deg,#84fab0,#8fd3f4)" },
  { emoji: "🌿", grad: "linear-gradient(135deg,#a8edea,#5fc3a1)" },
  { emoji: "☕", grad: "linear-gradient(135deg,#d299c2,#9a6b4f)" },
  { emoji: "🍤", grad: "linear-gradient(135deg,#fddb92,#d57b3f)" },
];

window.REVIEWS = [
  {
    stars: 5,
    name: "Marc · 🇫🇷",
    text: {
      en: "The grilled squid was incredible — fresh catch of the day and perfectly charred. Best seafood dinner in the city.",
      vi: "Mực nướng tuyệt vời — hải sản tươi trong ngày, nướng vừa đẹp. Bữa tối hải sản ngon nhất thành phố.",
    },
  },
  {
    stars: 5,
    name: "Lin · 🇸🇬",
    text: {
      en: "Lively waterfront vibe and generous portions. Online ordering made pickup effortless.",
      vi: "Không gian bên sông sôi động, phần ăn hậu hĩnh. Đặt online lấy món rất tiện.",
    },
  },
  {
    stars: 5,
    name: "Anna · 🇩🇪",
    text: {
      en: "Staff helped us pick shellfish we hadn't tried before. Everything tasted ocean-fresh.",
      vi: "Nhân viên giúp chọn hải sản chúng tôi chưa từng thử. Mọi món đều tươi như vừa đánh bắt.",
    },
  },
];
