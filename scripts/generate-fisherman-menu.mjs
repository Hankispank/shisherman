#!/usr/bin/env node
/**
 * Generates js/data.js with the full Fisherman menu from the content plan.
 * Preserves window.GALLERY and window.REVIEWS from the existing file.
 */

import fs from "fs";
import path from "path";
import vm from "vm";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const DATA_PATH = path.join(ROOT, "js", "data.js");

/** @param {string[]} tags */
function tags(...tags) {
  return tags.filter(Boolean);
}

/** Build one menu item */
function item(id, cat, price, emoji, tagList, nameEn, descEn, nameVi, descVi) {
  return {
    id,
    cat,
    price,
    emoji,
    tags: tagList,
    name: { en: nameEn, vi: nameVi },
    desc: { en: descEn, vi: descVi },
  };
}

const MENU_CATEGORIES = [
  { id: "popular", name: { en: "Popular", vi: "Phổ biến" } },
  { id: "breakfast", name: { en: "Breakfast", vi: "Bữa sáng" } },
  { id: "starters", name: { en: "Starters & Salads", vi: "Khai vị & Salad" } },
  { id: "mains", name: { en: "Mains", vi: "Món chính" } },
  { id: "pizzapasta", name: { en: "Pizza & Pasta", vi: "Pizza & Mì Ý" } },
  { id: "smoothies", name: { en: "Smoothies & Juices", vi: "Sinh tố & Nước ép" } },
  { id: "drinks", name: { en: "Drinks", vi: "Đồ uống" } },
  { id: "cocktails", name: { en: "Cocktails & Bar", vi: "Cocktail & Quầy bar" } },
  { id: "desserts", name: { en: "Desserts", vi: "Tráng miệng" } },
];

const MENU_ITEMS = [
  // ── Breakfast ──────────────────────────────────────────────
  item(
    "peanut-butter-toasts",
    "breakfast",
    60000,
    "🥪",
    tags("nuts"),
    "Peanut butter toasts",
    "Peanut butter, strawberry, banana & chia seeds on toasted brown bread",
    "Bánh mì nướng bơ đậu phộng",
    "Bơ đậu phộng, dâu, chuối và hạt chia trên bánh mì nâu nướng"
  ),
  item(
    "beetroot-hummus-toasts",
    "breakfast",
    60000,
    "🥪",
    tags(),
    "Beetroot hummus toasts",
    "House beetroot hummus & grilled mushroom on toasted brown bread",
    "Bánh mì nướng hummus củ dền",
    "Hummus củ dền nhà làm và nấm nướng trên bánh mì nâu nướng"
  ),
  item(
    "avo-toasts",
    "breakfast",
    60000,
    "🥑",
    tags(),
    "Avo toasts",
    "Avocado smashed with lime on toasted brown bread",
    "Bánh mì nướng bơ",
    "Bơ giã với chanh trên bánh mì nâu nướng"
  ),
  item(
    "spicy-chickpea-toast",
    "breakfast",
    60000,
    "🌶️",
    tags("spicy"),
    "Spicy chickpea toast",
    "Chickpea, chilli, tomato chutney & vegan yogurt on toast",
    "Bánh mì nướng đậu gà cay",
    "Đậu gà, ớt, mứt cà chua và sữa chua chay trên bánh mì nướng"
  ),
  item(
    "fresh-fruit-bowl",
    "breakfast",
    60000,
    "🍉",
    tags("raw"),
    "Fresh fruit bowl",
    "Wide selection of seasonal fruits & mint",
    "Tô trái cây tươi",
    "Đa dạng trái cây theo mùa và lá bạc hà"
  ),
  item(
    "vegan-pancakes",
    "breakfast",
    70000,
    "🥞",
    tags(),
    "Vegan pancakes",
    "Banana–oatmeal pancakes, strawberries, banana, shredded coconut, house coconut yogurt",
    "Bánh kếp chay",
    "Bánh kếp chuối–yến mạch, dâu, chuối, dừa sợi và sữa chua dừa nhà làm"
  ),
  item(
    "strawesome-smoothie-bowl",
    "breakfast",
    70000,
    "🍓",
    tags("nuts"),
    "Strawesome smoothie bowl",
    "Banana–strawberry base, peanut butter, oats, fruit, chia, coconut, nuts, coconut yogurt",
    "Bát sinh tố Strawesome",
    "Nền chuối–dâu, bơ đậu phộng, yến mạch, trái cây, chia, dừa, các loại hạt và sữa chua dừa"
  ),
  item(
    "sunrise-smoothie-bowl",
    "breakfast",
    80000,
    "🥭",
    tags("nuts", "popular"),
    "Sunrise smoothie bowl",
    "Mango base, peanut butter, oats, fruit, chia, coconut, nuts, coconut yogurt",
    "Bát sinh tố Sunrise",
    "Nền xoài, bơ đậu phộng, yến mạch, trái cây, chia, dừa, các loại hạt và sữa chua dừa"
  ),
  item(
    "pink-love-smoothie-bowl",
    "breakfast",
    80000,
    "🐉",
    tags("nuts"),
    "Pink Love smoothie bowl",
    "Red-dragon & banana base, peanut butter, oats, fruit, chia, coconut, nuts",
    "Bát sinh tố Pink Love",
    "Nền thanh long và chuối, bơ đậu phộng, yến mạch, trái cây, chia, dừa và các loại hạt"
  ),
  item(
    "brekky-burrito",
    "breakfast",
    80000,
    "🌯",
    tags(),
    "Brekky burrito",
    "Tofu scrambled with turmeric, black bean, capsicum, tomato & avocado in house wrap",
    "Burrito bữa sáng",
    "Đậu hũ xào nghệ, đậu đen, ớt chuông, cà chua và bơ trong bánh cuốn nhà làm"
  ),
  item(
    "crispy-potatoes",
    "breakfast",
    80000,
    "🥔",
    tags(),
    "Crispy potatoes",
    "Potatoes & chickpeas, paprika, spinach, cherry tomato, leek, kidney beans, garlic-herb-tomato base",
    "Khoai tây giòn",
    "Khoai tây và đậu gà, paprika, rau bina, cà chua bi, tỏi tây, đậu thận, sốt tỏi–thảo mộc–cà chua"
  ),
  item(
    "tofu-scrambled-with-veggies",
    "breakfast",
    80000,
    "🍳",
    tags(),
    "Tofu scrambled with veggies",
    "Turmeric tofu scramble, capsicum, onion, tomato, mushroom, brown bread",
    "Đậu hũ xào rau củ",
    "Đậu hũ xào nghệ, ớt chuông, hành, cà chua, nấm, kèm bánh mì nâu"
  ),
  item(
    "vegan-quesadilla",
    "breakfast",
    90000,
    "🫓",
    tags(),
    "Vegan quesadilla",
    "Black bean, corn, tomato, onion, capsicum, smashed avo, house vegan cheese in a tortilla",
    "Quesadilla chay",
    "Đậu đen, bắp, cà chua, hành, ớt chuông, bơ giã và phô mai chay nhà làm trong bánh tortilla"
  ),

  // ── Starters & Salads ──────────────────────────────────────
  item(
    "special-of-the-fisherman-starter",
    "starters",
    140000,
    "🍽️",
    tags("popular"),
    "Special of the Fisherman starter",
    "Falafel, fresh & fried spring rolls, mixed salad, brown bread, crispy potatoes with hummus, guacamole, tahini & tomato chutney",
    "Món khai vị đặc biệt The Fisherman",
    "Falafel, gỏi cuốn và chả giò, salad hỗn hợp, bánh mì nâu, khoai tây giòn kèm hummus, guacamole, tahini và mứt cà chua"
  ),
  item(
    "sweet-potato-fries",
    "starters",
    50000,
    "🍠",
    tags(),
    "Sweet potato fries",
    "Sweet-potato chips, vegan mayo, house tomato chutney",
    "Khoai lang chiên",
    "Khoai lang chiên, sốt mayo chay và mứt cà chua nhà làm"
  ),
  item(
    "french-fries",
    "starters",
    50000,
    "🍟",
    tags(),
    "French fries",
    "Fries, vegan mayo, house tomato chutney",
    "Khoai tây chiên",
    "Khoai tây chiên, sốt mayo chay và mứt cà chua nhà làm"
  ),
  item(
    "dip-your-bread",
    "starters",
    60000,
    "🥖",
    tags(),
    "Dip your bread",
    "Vegan brown bread with hummus, guacamole & tomato chutney",
    "Chấm bánh mì",
    "Bánh mì nâu chay với hummus, guacamole và mứt cà chua"
  ),
  item(
    "dip-your-tortillas",
    "starters",
    60000,
    "🫓",
    tags(),
    "Dip your tortillas",
    "Tortillas with hummus, guacamole & beetroot hummus",
    "Chấm bánh tortilla",
    "Bánh tortilla với hummus, guacamole và hummus củ dền"
  ),
  item(
    "fresh-spring-rolls",
    "starters",
    65000,
    "🥬",
    tags("raw"),
    "Fresh spring rolls (6pcs)",
    "Lettuce, tofu, noodles, kimchi, cucumber, tahini sauce",
    "Gỏi cuốn tươi (6 cuốn)",
    "Xà lách, đậu hũ, bún, kimchi, dưa leo, sốt tahini"
  ),
  item(
    "fried-vegetable-spring-rolls",
    "starters",
    65000,
    "🥢",
    tags(),
    "Fried vegetable spring rolls (6pcs)",
    "Rice paper, carrot, onion, mushroom, sweet & sour sauce",
    "Chả giò rau củ (6 cuốn)",
    "Bánh tráng, cà rốt, hành, nấm, sốt chua ngọt"
  ),
  item(
    "vegan-golden-bag",
    "starters",
    65000,
    "🥟",
    tags("nuts"),
    "Vegan golden bag",
    "Green-bean parcels: carrot, onion, mushroom, corn, bean sprout, peanut, soy",
    "Bánh bao vàng chay",
    "Bánh gói đậu cove: cà rốt, hành, nấm, bắp, giá, đậu phộng, xốt xì dầu"
  ),
  item(
    "summer-salad",
    "starters",
    70000,
    "🥗",
    tags("raw", "nuts"),
    "Summer salad",
    "Lettuce, mango, carrot, cucumber, bell pepper, cabbage, mint, bean sprout, peanuts, sweet & sour",
    "Salad mùa hè",
    "Xà lách, xoài, cà rốt, dưa leo, ớt chuông, bắp cải, bạc hà, giá, đậu phộng, sốt chua ngọt"
  ),
  item(
    "papaya-salad-grilled-tofu",
    "starters",
    70000,
    "🥗",
    tags("nuts"),
    "Papaya salad with grilled tofu",
    "Green papaya, carrot, onion, cabbage, mint, grilled tofu, nuts, sweet & sour",
    "Gỏi đu đủ với đậu hũ nướng",
    "Đu đủ xanh, cà rốt, hành, bắp cải, bạc hà, đậu hũ nướng, các loại hạt, sốt chua ngọt"
  ),
  item(
    "fresh-vegetables-tahini-hummus",
    "starters",
    70000,
    "🥕",
    tags("raw"),
    "Fresh vegetables, tahini & hummus",
    "Carrot, cherry tomato, cucumber, cauliflower, green bean",
    "Rau củ tươi, tahini & hummus",
    "Cà rốt, cà chua bi, dưa leo, súp lơ, đậu cove"
  ),
  item(
    "avocado-salad",
    "starters",
    80000,
    "🥑",
    tags("raw"),
    "Avocado salad",
    "Smashed avo, corn, tomato, cucumber, shallot, lime & toast",
    "Salad bơ",
    "Bơ giã, bắp, cà chua, dưa leo, hành lá, chanh và bánh mì nướng"
  ),
  item(
    "mushroom-broccoli-soup",
    "starters",
    60000,
    "🥣",
    tags(),
    "Mushroom & broccoli soup",
    "Broccoli, mushroom, onion, soy milk, served with toast",
    "Súp nấm & súp lơ xanh",
    "Súp lơ xanh, nấm, hành, sữa đậu nành, dùng kèm bánh mì nướng"
  ),
  item(
    "pumpkin-soup",
    "starters",
    60000,
    "🎃",
    tags(),
    "Pumpkin soup",
    "Pumpkin, onion, carrot, swirl of coconut cream, toast",
    "Súp bí đỏ",
    "Bí đỏ, hành, cà rốt, kem dừa, dùng kèm bánh mì nướng"
  ),

  // ── Extras / sides (starters) ──────────────────────────────
  item("extra-brown-rice", "starters", 10000, "🍚", tags(), "Brown rice", "Side of brown rice", "Cơm gạo lứt", "Phần cơm gạo lứt thêm"),
  item("extra-sauteed-morning-glory", "starters", 20000, "🥬", tags(), "Sautéed morning glory", "Side of sautéed morning glory", "Rau muống xào", "Phần rau muống xào thêm"),
  item("extra-crispy-potatoes", "starters", 20000, "🥔", tags(), "Crispy potatoes (extra)", "Side of crispy potatoes", "Khoai tây giòn (món thêm)", "Phần khoai tây giòn thêm"),
  item("extra-grilled-tofu", "starters", 20000, "🧈", tags(), "Grilled tofu", "Side of grilled tofu", "Đậu hũ nướng", "Phần đậu hũ nướng thêm"),
  item("extra-brown-bread", "starters", 25000, "🍞", tags(), "Brown bread", "Side of vegan brown bread", "Bánh mì nâu", "Phần bánh mì nâu chay thêm"),
  item("extra-hummus", "starters", 25000, "🫘", tags(), "Hummus", "Side of house hummus", "Hummus", "Phần hummus nhà làm thêm"),
  item("extra-sauteed-mushrooms", "starters", 25000, "🍄", tags(), "Sautéed mushrooms", "Side of sautéed mushrooms", "Nấm xào", "Phần nấm xào thêm"),
  item("extra-guacamole", "starters", 30000, "🥑", tags(), "Guacamole", "Side of house guacamole", "Guacamole", "Phần guacamole nhà làm thêm"),
  item("extra-falafel-3pcs", "starters", 30000, "🧆", tags(), "Falafel (3pcs)", "Three falafel patties", "Falafel (3 viên)", "Ba viên falafel"),
  item("extra-avocado", "starters", 30000, "🥑", tags(), "Avocado", "Side of fresh avocado", "Bơ", "Phần bơ tươi thêm"),

  // ── Mains ──────────────────────────────────────────────────
  item(
    "zoodles-avo-pesto",
    "mains",
    80000,
    "🥒",
    tags("nuts"),
    "Zoodles with avo pesto",
    "Zucchini noodles, avocado, Vietnamese basil, cashew sauce, cherry tomato",
    "Mì bí xanh sốt bơ pesto",
    "Sợi bí xanh, bơ, húng quế Việt, sốt hạt điều, cà chua bi"
  ),
  item(
    "zoodles-tomato-sauce",
    "mains",
    80000,
    "🥒",
    tags(),
    "Zoodles with tomato sauce",
    "Zucchini noodles, onion, capsicum, house tomato sauce",
    "Mì bí xanh sốt cà chua",
    "Sợi bí xanh, hành, ớt chuông, sốt cà chua nhà làm"
  ),
  item(
    "pumpkin-gnocchi",
    "mains",
    85000,
    "🍝",
    tags(),
    "Pumpkin gnocchi",
    "House pumpkin pasta, sautéed spinach, mushroom, cherry tomato, leek, basil pesto",
    "Gnocchi bí đỏ",
    "Mì bí đỏ nhà làm, rau bina xào, nấm, cà chua bi, tỏi tây, pesto húng quế"
  ),
  item(
    "ham-cheese-burger-sweet-potato-fries",
    "mains",
    110000,
    "🍔",
    tags(),
    "Ham & cheese burger + sweet potato fries",
    "Vegan ham & house cheese, mayo, lettuce, tomato, cucumber, avo, chutney, bun + fries",
    "Burger giăm bông phô mai + khoai lang chiên",
    "Giăm bông và phô mai chay nhà làm, mayo, salad, cà chua, dưa leo, bơ, mứt chutney, bánh burger + khoai lang chiên"
  ),
  item(
    "vegan-burger-sweet-potato-fries",
    "mains",
    120000,
    "🍔",
    tags("popular"),
    "Vegan burger + sweet potato fries",
    "Chickpea & black-bean patty, mayo, salad, avo, chutney, bun + fries",
    "Burger chay + khoai lang chiên",
    "Chả đậu gà và đậu đen, mayo, salad, bơ, mứt chutney, bánh burger + khoai lang chiên"
  ),
  item(
    "vegan-sandwich-sweet-potato-fries",
    "mains",
    110000,
    "🥪",
    tags(),
    "Vegan sandwich + sweet potato fries",
    "Chickpea & corn patty, mayo, salad, chutney, toasted + fries",
    "Sandwich chay + khoai lang chiên",
    "Chả đậu gà và bắp, mayo, salad, mứt chutney, bánh nướng + khoai lang chiên"
  ),
  item(
    "ham-cheese-sandwich-sweet-potato-fries",
    "mains",
    110000,
    "🥪",
    tags(),
    "Ham & cheese sandwich + sweet potato fries",
    "Vegan ham & cheese, mayo, salad, chutney, toasted + fries",
    "Sandwich giăm bông phô mai + khoai lang chiên",
    "Giăm bông và phô mai chay, mayo, salad, mứt chutney, bánh nướng + khoai lang chiên"
  ),
  item(
    "tofu-chips",
    "mains",
    80000,
    "🍤",
    tags(),
    "Tofu & chips",
    "Deep-fried tofu & fries, coleslaw, tomato chutney, tartare",
    "Đậu hũ chiên & khoai tây",
    "Đậu hũ chiên giòn và khoai tây chiên, salad bắp cải, mứt cà chua, sốt tartare"
  ),
  item(
    "crispy-mushroom",
    "mains",
    70000,
    "🍄",
    tags("spicy"),
    "Crispy mushroom",
    "Deep-fried mushroom, coleslaw, chilli sauce, vegan mayo",
    "Nấm chiên giòn",
    "Nấm chiên giòn, salad bắp cải, tương ớt, sốt mayo chay"
  ),
  item(
    "zucchini-fritters",
    "mains",
    80000,
    "🥒",
    tags(),
    "Zucchini fritters",
    "Zucchini & carrot patty, tomato chutney, tartare",
    "Bánh bí xanh chiên",
    "Chả bí xanh và cà rốt, mứt cà chua, sốt tartare"
  ),
  item(
    "noodles-with-vegetables",
    "mains",
    85000,
    "🍜",
    tags(),
    "Noodles with vegetables",
    "Rice noodles, carrot, mushroom, bell pepper, onion, zucchini, bok choy",
    "Mì xào rau củ",
    "Bún, cà rốt, nấm, ớt chuông, hành, bí xanh, cải thìa"
  ),
  item(
    "noodles-falafel-tofu",
    "mains",
    90000,
    "🍜",
    tags(),
    "Noodles with falafel & tofu",
    "Rice noodles, vegetables, falafel, fried spring rolls, tofu, sweet & sour",
    "Mì với falafel & đậu hũ",
    "Bún, rau củ, falafel, chả giò, đậu hũ, sốt chua ngọt"
  ),
  item(
    "chickpea-curry",
    "mains",
    90000,
    "🍛",
    tags(),
    "Chickpea curry",
    "Chickpea, onion, coconut, tomato base, coconut yogurt, brown rice & salad",
    "Cà ri đậu gà",
    "Đậu gà, hành, dừa, sốt cà chua, sữa chua dừa, cơm gạo lứt và salad"
  ),
  item(
    "green-curry",
    "mains",
    95000,
    "🍛",
    tags("spicy"),
    "Green curry",
    "Green bean, tofu, carrot, baby corn, zucchini, mushroom, broccoli, brown rice & salad",
    "Cà ri xanh",
    "Đậu cove, đậu hũ, cà rốt, bắp non, bí xanh, nấm, súp lơ xanh, cơm gạo lứt và salad"
  ),
  item(
    "stir-fried-pasta-vegetables-tofu",
    "mains",
    100000,
    "🍝",
    tags(),
    "Stir-fried pasta with vegetables & tofu",
    "Brown pasta, carrot, onion, capsicum, broccoli, mushroom, tofu, bok choy",
    "Mì xào rau củ & đậu hũ",
    "Mì nâu, cà rốt, hành, ớt chuông, súp lơ xanh, nấm, đậu hũ, cải thìa"
  ),
  item(
    "red-curry",
    "mains",
    100000,
    "🍛",
    tags("spicy"),
    "Red curry",
    "Mushroom, green bean, tofu, carrot, onion, capsicum, zucchini, eggplant, chilli, rice & salad",
    "Cà ri đỏ",
    "Nấm, đậu cove, đậu hũ, cà rốt, hành, ớt chuông, bí xanh, cà tím, ớt, cơm và salad"
  ),
  item(
    "potato-carrot-curry",
    "mains",
    100000,
    "🍛",
    tags(),
    "Potato & carrot curry",
    "Potato, carrot, mushroom, onion, tomato, brown rice & salad",
    "Cà ri khoai tây & cà rốt",
    "Khoai tây, cà rốt, nấm, hành, cà chua, cơm gạo lứt và salad"
  ),
  item(
    "falafel-fresh-salad",
    "mains",
    90000,
    "🧆",
    tags(),
    "Falafel with fresh salad",
    "Falafel patties, fresh salad greens, tahini",
    "Falafel với salad tươi",
    "Viên falafel, rau salad tươi, sốt tahini"
  ),
  item(
    "mushroom-tofu-patties",
    "mains",
    80000,
    "🍄",
    tags(),
    "Mushroom & tofu patties",
    "Pan-fried mushroom & tofu patties, brown bread & salad",
    "Chả nấm & đậu hũ",
    "Chả nấm và đậu hũ chiên, bánh mì nâu và salad"
  ),
  item(
    "buddha-bowl",
    "mains",
    95000,
    "🥗",
    tags("popular"),
    "Buddha bowl",
    "Brown rice, chickpea, pumpkin, avocado, black beans, salad",
    "Bát Buddha",
    "Cơm gạo lứt, đậu gà, bí đỏ, bơ, đậu đen và salad"
  ),
  item(
    "falafel-bowl",
    "mains",
    100000,
    "🧆",
    tags(),
    "Falafel bowl",
    "Falafel, baby tomato, salad, corn, hummus, tofu, tahini dressing",
    "Bát falafel",
    "Falafel, cà chua bi, salad, bắp, hummus, đậu hũ, sốt tahini"
  ),
  item(
    "special-bowl",
    "mains",
    110000,
    "🥗",
    tags(),
    "Special bowl",
    "Brown rice, smashed avo, red cabbage, corn, red bean, baked sweet potato, mushroom, tortillas, tahini",
    "Bát đặc biệt",
    "Cơm gạo lứt, bơ giã, bắp cải đỏ, bắp, đậu đỏ, khoai lang nướng, nấm, bánh tortilla, tahini"
  ),
  item(
    "mexican-wrap-extra-side",
    "mains",
    120000,
    "🌯",
    tags(),
    "Mexican wrap + extra side",
    "Black beans, brown rice, corn, onion, pepper, tomato, lettuce, spices, lime in tortilla + crispy potatoes, chutney, avo, coconut yogurt",
    "Cuốn Mexico + món kèm",
    "Đậu đen, cơm gạo lứt, bắp, hành, ớt, cà chua, xà lách, gia vị, chanh trong tortilla + khoai tây giòn, mứt chutney, bơ, sữa chua dừa"
  ),
  item(
    "tofu-tomato",
    "mains",
    95000,
    "🍅",
    tags(),
    "Tofu & tomato",
    "Fried tofu, tomato base, onion, tomato sauce, brown rice & salad",
    "Đậu hũ sốt cà chua",
    "Đậu hũ chiên, sốt cà chua, hành, cơm gạo lứt và salad"
  ),
  item(
    "fried-brown-rice-vegetables",
    "mains",
    85000,
    "🍚",
    tags(),
    "Fried brown rice with vegetables",
    "Carrot, green bean, corn, onion, zucchini, soy sauce",
    "Cơm gạo lứt chiên rau củ",
    "Cà rốt, đậu cove, bắp, hành, bí xanh, xốt xì dầu"
  ),
  item(
    "fried-brown-rice-pineapple",
    "mains",
    85000,
    "🍍",
    tags(),
    "Fried brown rice with pineapple",
    "Onion, capsicum, pineapple, spring onion, soy sauce",
    "Cơm gạo lứt chiên dứa",
    "Hành, ớt chuông, dứa, hành lá, xốt xì dầu"
  ),
  item(
    "vegan-bibimbap",
    "mains",
    95000,
    "🍲",
    tags(),
    "Vegan bibimbap",
    "Tofu, spinach, carrot, mushroom, zucchini, bean sprout, brown rice",
    "Bibimbap chay",
    "Đậu hũ, rau bina, cà rốt, nấm, bí xanh, giá, cơm gạo lứt"
  ),
  item(
    "morning-glory-mushroom",
    "mains",
    65000,
    "🥬",
    tags(),
    "Morning glory with mushroom",
    "Sautéed morning glory, mushroom, garlic",
    "Rau muống xào nấm",
    "Rau muống xào, nấm, tỏi"
  ),
  item(
    "eggplant-heaven",
    "mains",
    80000,
    "🍆",
    tags(),
    "Eggplant heaven",
    "Eggplant, potatoes, onion, tomato gravy, brown rice",
    "Thiên đường cà tím",
    "Cà tím, khoai tây, hành, sốt cà chua, cơm gạo lứt"
  ),
  item(
    "braised-eggplant-clay-pot",
    "mains",
    80000,
    "🍆",
    tags(),
    "Braised eggplant in clay pot",
    "Eggplant, onion, celery, soy sauce, brown rice",
    "Cà tím kho nồi đất",
    "Cà tím, hành, cần tây, xốt xì dầu, cơm gạo lứt"
  ),
  item(
    "braised-tofu-mushroom-clay-pot",
    "mains",
    90000,
    "🍲",
    tags("spicy"),
    "Braised tofu & mushroom in clay pot",
    "Tofu, mushroom, carrot, onion, ginger, shallot, chilli, spring onion, brown rice",
    "Đậu hũ nấm kho nồi đất",
    "Đậu hũ, nấm, cà rốt, hành, gừng, hành lá, ớt, cơm gạo lứt"
  ),
  item(
    "five-spice-tofu",
    "mains",
    90000,
    "🍢",
    tags(),
    "Five-spice tofu",
    "Sautéed tofu, capsicum, cucumber, tomato, shallot, fries & salad",
    "Đậu hũ ngũ vị",
    "Đậu hũ xào, ớt chuông, dưa leo, cà chua, hành lá, khoai tây chiên và salad"
  ),
  item(
    "vegan-pho",
    "mains",
    70000,
    "🍜",
    tags("popular"),
    "Vegan phở",
    "Noodle soup, carrot, onion, mushroom, white cabbage, spring onion, lettuce, mint, basil, bean sprout, soy",
    "Phở chay",
    "Phở nước dùng rau củ, cà rốt, hành, nấm, bắp cải, hành lá, xà lách, bạc hà, húng quế, giá, xì dầu"
  ),

  // ── Pizza & Pasta ──────────────────────────────────────────
  item(
    "spinach-mushroom-garlic-pizza",
    "pizzapasta",
    110000,
    "🍕",
    tags(),
    "Spinach, mushroom & garlic pizza",
    "House vegan cheese, tomato sauce, fresh tomato, spinach, mushroom, garlic",
    "Pizza rau bina, nấm & tỏi",
    "Phô mai chay nhà làm, sốt cà chua, cà chua tươi, rau bina, nấm, tỏi"
  ),
  item(
    "ham-cheese-pizza",
    "pizzapasta",
    100000,
    "🍕",
    tags(),
    "Ham & cheese pizza",
    "House vegan cheese, tomato sauce, fresh tomato, vegan ham, olives",
    "Pizza giăm bông phô mai",
    "Phô mai chay nhà làm, sốt cà chua, cà chua tươi, giăm bông chay, ô liu"
  ),
  item(
    "tomato-pizza",
    "pizzapasta",
    90000,
    "🍕",
    tags(),
    "Tomato pizza",
    "House vegan cheese, tomato sauce, fresh tomato, basil",
    "Pizza cà chua",
    "Phô mai chay nhà làm, sốt cà chua, cà chua tươi, húng quế"
  ),
  item(
    "special-vegan-pizza",
    "pizzapasta",
    120000,
    "🍕",
    tags("popular"),
    "Special vegan pizza",
    "House vegan cheese, tomato sauce, fresh tomato, capsicum, vegan ham, corn, olives",
    "Pizza chay đặc biệt",
    "Phô mai chay nhà làm, sốt cà chua, cà chua tươi, ớt chuông, giăm bông chay, bắp, ô liu"
  ),
  item(
    "vegan-spaghetti-tomato-sauce",
    "pizzapasta",
    90000,
    "🍝",
    tags(),
    "Vegan spaghetti, tomato sauce",
    "Spaghetti, onion, fresh tomato, tomato sauce",
    "Spaghetti sốt cà chua",
    "Spaghetti, hành, cà chua tươi, sốt cà chua"
  ),
  item(
    "vegan-spaghetti-tofu-bolognese",
    "pizzapasta",
    110000,
    "🍝",
    tags(),
    "Vegan spaghetti, tofu bolognese",
    "Spaghetti, tofu, onion, carrot, fresh tomato, tomato sauce",
    "Spaghetti bolognese đậu hũ",
    "Spaghetti, đậu hũ, hành, cà rốt, cà chua tươi, sốt cà chua"
  ),
  item(
    "vegan-spaghetti-mushroom-cream",
    "pizzapasta",
    100000,
    "🍝",
    tags(),
    "Vegan spaghetti, mushroom & cream soy milk",
    "Spaghetti, onion, mushroom, cream soy milk",
    "Spaghetti nấm sốt kem đậu nành",
    "Spaghetti, hành, nấm, kem sữa đậu nành"
  ),
  item(
    "vegan-pasta-tomato-sauce",
    "pizzapasta",
    90000,
    "🍝",
    tags(),
    "Vegan pasta, tomato sauce",
    "Brown pasta, onion, fresh tomato, sauce, parsley, vegan cheese",
    "Mì nâu sốt cà chua",
    "Mì nâu, hành, cà chua tươi, sốt, ngò rí, phô mai chay"
  ),
  item(
    "vegan-pasta-tofu-bolognese",
    "pizzapasta",
    110000,
    "🍝",
    tags(),
    "Vegan pasta, tofu bolognese",
    "Brown pasta, tofu, onion, carrot, fresh tomato, tomato sauce",
    "Mì nâu bolognese đậu hũ",
    "Mì nâu, đậu hũ, hành, cà rốt, cà chua tươi, sốt cà chua"
  ),
  item(
    "vegan-spaghetti-carbonara",
    "pizzapasta",
    110000,
    "🍝",
    tags(),
    "Vegan spaghetti carbonara",
    "Spaghetti, vegan ham, onion, cream soy milk",
    "Spaghetti carbonara chay",
    "Spaghetti, giăm bông chay, hành, kem sữa đậu nành"
  ),

  // ── Smoothies (60000) ──────────────────────────────────────
  item(
    "choco-coco-smoothie",
    "smoothies",
    60000,
    "🥥",
    tags(),
    "Choco coco",
    "Coconut milk, banana, cacao, avocado, mint",
    "Choco coco",
    "Sữa dừa, chuối, ca cao, bơ, bạc hà"
  ),
  item(
    "happy-belly-smoothie",
    "smoothies",
    60000,
    "🍌",
    tags(),
    "Happy belly",
    "Banana, pineapple, coconut water, ginger",
    "Happy belly",
    "Chuối, dứa, nước dừa, gừng"
  ),
  item(
    "sweet-but-passionate-smoothie",
    "smoothies",
    60000,
    "🥜",
    tags("nuts"),
    "Sweet but passionate",
    "Coconut milk, banana, peanut butter, lime, passion fruit",
    "Sweet but passionate",
    "Sữa dừa, chuối, bơ đậu phộng, chanh, chanh dây"
  ),
  item(
    "golden-babe-smoothie",
    "smoothies",
    60000,
    "🥭",
    tags(),
    "Golden babe",
    "Turmeric, mango, coconut water, lime",
    "Golden babe",
    "Nghệ, xoài, nước dừa, chanh"
  ),
  item(
    "green-monster-smoothie",
    "smoothies",
    60000,
    "🥬",
    tags(),
    "Green monster",
    "Celery, cucumber, pineapple, apple, coconut water",
    "Green monster",
    "Cần tây, dưa leo, dứa, táo, nước dừa"
  ),
  item(
    "so-tropical-smoothie",
    "smoothies",
    60000,
    "🍉",
    tags(),
    "So tropical",
    "Watermelon, strawberry, mango, passion fruit, mint, ginger",
    "So tropical",
    "Dưa hấu, dâu, xoài, chanh dây, bạc hà, gừng"
  ),
  item(
    "oh-my-coconut-smoothie",
    "smoothies",
    60000,
    "🥥",
    tags(),
    "Oh my coconut",
    "Coconut water, coconut meat, coconut sugar, hint of sea salt",
    "Oh my coconut",
    "Nước dừa, cơm dừa, đường dừa, chút muối biển"
  ),

  // ── Juice blends (65000) ───────────────────────────────────
  item(
    "red-love-juice",
    "smoothies",
    65000,
    "🧃",
    tags(),
    "Red Love",
    "Orange, apple, beetroot",
    "Red Love",
    "Cam, táo, củ dền"
  ),
  item(
    "kick-start-your-day-juice",
    "smoothies",
    65000,
    "🧃",
    tags(),
    "Kick start your day",
    "Lemon, carrot, apple, beetroot",
    "Kick start your day",
    "Chanh, cà rốt, táo, củ dền"
  ),
  item(
    "ultimate-green-detox-juice",
    "smoothies",
    65000,
    "🧃",
    tags(),
    "The ultimate green detox",
    "Morning glory, lettuce, celery, apple, cucumber, lime",
    "The ultimate green detox",
    "Rau muống, xà lách, cần tây, táo, dưa leo, chanh"
  ),
  item(
    "i-want-some-passion-juice",
    "smoothies",
    65000,
    "🧃",
    tags(),
    "I want some passion",
    "Passion fruit, watermelon, lime, mint",
    "I want some passion",
    "Chanh dây, dưa hấu, chanh, bạc hà"
  ),
  item(
    "pack-me-vitamin-c-juice",
    "smoothies",
    65000,
    "🧃",
    tags(),
    "Pack me with vitamin C",
    "Guava, cucumber, apple, lime, mint",
    "Pack me with vitamin C",
    "Ổi, dưa leo, táo, chanh, bạc hà"
  ),
  item(
    "magic-hangover-cure-juice",
    "smoothies",
    65000,
    "🧃",
    tags(),
    "Magic hangover cure",
    "Coconut water, splash of pineapple",
    "Magic hangover cure",
    "Nước dừa, chút dứa"
  ),
  item(
    "lets-spice-it-up-juice",
    "smoothies",
    65000,
    "🌶️",
    tags("spicy"),
    "Let's spice it up",
    "Carrot, ginger, pineapple, chilli",
    "Let's spice it up",
    "Cà rốt, gừng, dứa, ớt"
  ),

  // ── Drinks ─────────────────────────────────────────────────
  item(
    "vietnamese-coffee",
    "drinks",
    35000,
    "☕",
    tags(),
    "Vietnamese coffee",
    "Traditional Vietnamese drip coffee",
    "Cà phê Việt Nam",
    "Cà phê phin truyền thống"
  ),
  item(
    "coconut-coffee",
    "drinks",
    45000,
    "☕",
    tags("popular"),
    "Coconut coffee",
    "Vietnamese coffee with coconut cream",
    "Cà phê dừa",
    "Cà phê phin với kem dừa"
  ),
  item(
    "hot-chocolate",
    "drinks",
    40000,
    "🍫",
    tags(),
    "Hot chocolate",
    "Rich vegan hot chocolate",
    "Sô-cô-la nóng",
    "Sô-cô-la nóng chay đậm vị"
  ),
  item(
    "tea",
    "drinks",
    35000,
    "🍵",
    tags(),
    "Tea",
    "Green tea, ginger tea, or Lipton tea",
    "Trà",
    "Trà xanh, trà gừng hoặc trà Lipton"
  ),
  item(
    "fresh-coconut",
    "drinks",
    45000,
    "🥥",
    tags(),
    "Fresh coconut",
    "Whole fresh coconut, served chilled",
    "Dừa tươi",
    "Trái dừa tươi, phục vụ lạnh"
  ),
  item(
    "fresh-juice",
    "drinks",
    50000,
    "🧃",
    tags(),
    "Fresh juice",
    "Choose your flavor: watermelon, pineapple, lemon, apple, carrot, passion fruit, banana, mango, orange, or beetroot",
    "Nước ép tươi",
    "Chọn vị: dưa hấu, dứa, chanh, táo, cà rốt, chanh dây, chuối, xoài, cam hoặc củ dền"
  ),
  item("huda-beer", "drinks", 25000, "🍺", tags("alcohol"), "Huda beer", "Local Vietnamese lager", "Bia Huda", "Bia lager Việt Nam"),
  item("larue-beer", "drinks", 25000, "🍺", tags("alcohol"), "Larue beer", "Local Vietnamese lager", "Bia Larue", "Bia lager Việt Nam"),
  item("saigon-beer", "drinks", 25000, "🍺", tags("alcohol"), "Saigon beer", "Local Vietnamese lager", "Bia Sài Gòn", "Bia lager Việt Nam"),
  item(
    "tiger-crystal-beer",
    "drinks",
    30000,
    "🍺",
    tags("alcohol"),
    "Tiger Crystal beer",
    "Tiger Crystal lager",
    "Bia Tiger Crystal",
    "Bia Tiger Crystal"
  ),
  item(
    "soft-drink",
    "drinks",
    25000,
    "🥤",
    tags(),
    "Soft drink",
    "Coke, Coke Light, Fanta, Sprite, soda, or tonic",
    "Nước ngọt",
    "Coca, Coca Light, Fanta, Sprite, soda hoặc tonic"
  ),
  item("water-small", "drinks", 15000, "💧", tags(), "Water (small)", "Small bottled water", "Nước suối (nhỏ)", "Chai nước suối size nhỏ"),
  item("water-sparkling", "drinks", 25000, "💧", tags(), "Water (sparkling)", "Sparkling mineral water", "Nước có ga", "Nước khoáng có ga"),
  item("water-big", "drinks", 30000, "💧", tags(), "Water (big)", "Large bottled water", "Nước suối (lớn)", "Chai nước suối size lớn"),

  // ── Cocktails — Special (97000) ────────────────────────────
  item(
    "fisherman-colour",
    "cocktails",
    97000,
    "🍹",
    tags("alcohol", "popular"),
    "Fisherman Colour",
    "Rum, midori, passion fruit, sugar syrup, lime",
    "Fisherman Colour",
    "Rum, midori, chanh dây, siro đường, chanh"
  ),
  item(
    "pimms-cup",
    "cocktails",
    97000,
    "🍹",
    tags("alcohol"),
    "Pimm's Cup",
    "Dark rum, passion fruit, peach liqueur, sugar",
    "Pimm's Cup",
    "Rum đen, chanh dây, rượu đào, đường"
  ),
  item(
    "jack-smash",
    "cocktails",
    97000,
    "🍹",
    tags("alcohol"),
    "Jack smash",
    "Whiskey, mint, lime, sugar syrup, angostura",
    "Jack smash",
    "Whiskey, bạc hà, chanh, siro đường, angostura"
  ),
  item(
    "blue-highball",
    "cocktails",
    97000,
    "🍹",
    tags("alcohol"),
    "Blue Highball",
    "Cachaça, blue curaçao, vanilla syrup, pineapple, lime",
    "Blue Highball",
    "Cachaça, blue curaçao, siro vani, dứa, chanh"
  ),
  item(
    "summer-time",
    "cocktails",
    97000,
    "🍹",
    tags("alcohol"),
    "Summer Time",
    "Gin, strawberry, lime, sugar syrup",
    "Summer Time",
    "Gin, dâu, chanh, siro đường"
  ),
  item(
    "try-me-baby",
    "cocktails",
    97000,
    "🍹",
    tags("alcohol"),
    "Try me baby",
    "Gin, cucumber juice & syrup, lime, soda",
    "Try me baby",
    "Gin, nước và siro dưa leo, chanh, soda"
  ),

  // ── Cocktails — Classic (85000) ────────────────────────────
  item(
    "daiquiri",
    "cocktails",
    85000,
    "🍹",
    tags("alcohol"),
    "Daiquiri",
    "Classic daiquiri — strawberry or mango",
    "Daiquiri",
    "Daiquiri cổ điển — dâu hoặc xoài"
  ),
  item(
    "mojito",
    "cocktails",
    85000,
    "🍹",
    tags("alcohol"),
    "Mojito",
    "House mojito — beetroot or passion fruit",
    "Mojito",
    "Mojito nhà làm — củ dền hoặc chanh dây"
  ),
  item(
    "long-island-iced-tea",
    "cocktails",
    85000,
    "🍹",
    tags("alcohol"),
    "Long Island iced tea",
    "Long Island iced tea",
    "Long Island trà đá",
    "Long Island trà đá"
  ),
  item(
    "margarita",
    "cocktails",
    85000,
    "🍹",
    tags("alcohol"),
    "Margarita",
    "Classic margarita",
    "Margarita",
    "Margarita cổ điển"
  ),
  item(
    "passion-fruit-martini",
    "cocktails",
    85000,
    "🍹",
    tags("alcohol"),
    "Passion fruit Martini",
    "Passion fruit martini",
    "Martini chanh dây",
    "Martini chanh dây"
  ),
  item(
    "chocolate-martini",
    "cocktails",
    85000,
    "🍹",
    tags("alcohol"),
    "Chocolate Martini",
    "Vodka, Baileys, chocolate",
    "Chocolate Martini",
    "Vodka, Baileys, sô-cô-la"
  ),
  item(
    "caipirinha",
    "cocktails",
    85000,
    "🍹",
    tags("alcohol"),
    "Caipirinha",
    "Classic Brazilian caipirinha",
    "Caipirinha",
    "Caipirinha Brazil cổ điển"
  ),
  item(
    "pina-colada",
    "cocktails",
    85000,
    "🍹",
    tags("alcohol"),
    "Piña colada",
    "Classic piña colada",
    "Piña colada",
    "Piña colada cổ điển"
  ),
  item(
    "singapore-sling",
    "cocktails",
    85000,
    "🍹",
    tags("alcohol"),
    "Singapore sling",
    "Classic Singapore sling",
    "Singapore sling",
    "Singapore sling cổ điển"
  ),
  item(
    "old-fashioned",
    "cocktails",
    85000,
    "🍹",
    tags("alcohol"),
    "Old fashioned",
    "Classic old fashioned",
    "Old fashioned",
    "Old fashioned cổ điển"
  ),
  item(
    "mai-tai",
    "cocktails",
    85000,
    "🍹",
    tags("alcohol"),
    "Mai Tai",
    "Classic Mai Tai",
    "Mai Tai",
    "Mai Tai cổ điển"
  ),

  // ── Mocktails (69000) ──────────────────────────────────────
  item(
    "lucky-sunshine",
    "cocktails",
    69000,
    "🍹",
    tags(),
    "Lucky Sunshine",
    "House mocktail — bright and refreshing",
    "Lucky Sunshine",
    "Mocktail nhà làm — tươi mát và sảng khoái"
  ),
  item(
    "virgin-pina-colada",
    "cocktails",
    69000,
    "🍹",
    tags(),
    "Virgin Piña Colada",
    "Non-alcoholic piña colada",
    "Virgin Piña Colada",
    "Piña colada không cồn"
  ),
  item(
    "virgin-mojito",
    "cocktails",
    69000,
    "🍹",
    tags(),
    "Virgin Mojito",
    "Non-alcoholic mojito with mint and lime",
    "Virgin Mojito",
    "Mojito không cồn với bạc hà và chanh"
  ),
  item(
    "an-bang-beach",
    "cocktails",
    69000,
    "🍹",
    tags("popular"),
    "An Bang Beach",
    "House mocktail inspired by An Bang Beach",
    "An Bang Beach",
    "Mocktail nhà làm lấy cảm hứng từ bãi biển An Bàng"
  ),
  item(
    "shirley-temple",
    "cocktails",
    69000,
    "🍹",
    tags(),
    "Shirley Temple",
    "Classic Shirley Temple mocktail",
    "Shirley Temple",
    "Mocktail Shirley Temple cổ điển"
  ),

  // ── Spirits (70000) ────────────────────────────────────────
  item("whisky", "cocktails", 70000, "🥃", tags("alcohol"), "Whisky", "Whisky — neat or mixed", "Whisky", "Whisky — uống nguyên chất hoặc pha"),
  item("gin", "cocktails", 70000, "🥃", tags("alcohol"), "Gin", "Gin — neat or mixed", "Gin", "Gin — uống nguyên chất hoặc pha"),
  item("vodka", "cocktails", 70000, "🥃", tags("alcohol"), "Vodka", "Vodka — neat or mixed", "Vodka", "Vodka — uống nguyên chất hoặc pha"),
  item("tequila", "cocktails", 70000, "🥃", tags("alcohol"), "Tequila", "Tequila — neat or mixed", "Tequila", "Tequila — uống nguyên chất hoặc pha"),
  item("liquor", "cocktails", 70000, "🥃", tags("alcohol"), "Liquor", "House liquor selection — neat or mixed", "Rượu mùi", "Rượu mùi nhà chọn — uống nguyên chất hoặc pha"),

  // ── Desserts ───────────────────────────────────────────────
  item(
    "ice-cream",
    "desserts",
    50000,
    "🍨",
    tags(),
    "Ice cream",
    "Choose your flavor: mango, strawberry, coconut, avocado, or chocolate",
    "Kem",
    "Chọn vị: xoài, dâu, dừa, bơ hoặc sô-cô-la"
  ),
  item(
    "banana-fritters-chocolate-mousse",
    "desserts",
    50000,
    "🍌",
    tags(),
    "Banana fritters with vegan chocolate mousse",
    "Crispy banana fritters served with vegan chocolate mousse",
    "Chuối chiên với mousse sô-cô-la chay",
    "Chuối chiên giòn kèm mousse sô-cô-la chay"
  ),
  item(
    "vegan-yogurt-fresh-fruit",
    "desserts",
    50000,
    "🍧",
    tags(),
    "Vegan yogurt with fresh fruit",
    "House vegan yogurt topped with seasonal fresh fruit",
    "Sữa chua chay với trái cây tươi",
    "Sữa chua chay nhà làm phủ trái cây tươi theo mùa"
  ),
  item(
    "vegan-chocolate-mousse",
    "desserts",
    50000,
    "🍫",
    tags(),
    "Vegan chocolate mousse",
    "Rich house-made vegan chocolate mousse",
    "Mousse sô-cô-la chay",
    "Mousse sô-cô-la chay đậm vị nhà làm"
  ),
  item(
    "fresh-fruits-dessert",
    "desserts",
    60000,
    "🍉",
    tags("raw"),
    "Fresh fruits",
    "Platter of seasonal fresh fruits",
    "Trái cây tươi",
    "Đĩa trái cây tươi theo mùa"
  ),
];

const HEADER = `/*
 * ============================================================
 *  EDITABLE FILE — menu, gallery & review content
 * ------------------------------------------------------------
 *  Filled by Researcher apply step. See Researcher/runs/<slug>/research.json
 * ============================================================
 */`;

function loadPreservedSections(filePath) {
  const content = fs.readFileSync(filePath, "utf8");
  const sandbox = { window: {} };
  vm.runInContext(content, vm.createContext(sandbox));
  return {
    gallery: sandbox.window.GALLERY,
    reviews: sandbox.window.REVIEWS,
  };
}

function serializeBlock(name, value) {
  return `window.${name} = ${JSON.stringify(value, null, 2)};`;
}

function main() {
  const { gallery, reviews } = loadPreservedSections(DATA_PATH);

  const output = [
    HEADER,
    "",
    serializeBlock("MENU_CATEGORIES", MENU_CATEGORIES),
    "",
    serializeBlock("MENU_ITEMS", MENU_ITEMS),
    "",
    serializeBlock("GALLERY", gallery),
    "",
    serializeBlock("REVIEWS", reviews),
    "",
  ].join("\n");

  fs.writeFileSync(DATA_PATH, output, "utf8");

  const popularTagged = MENU_ITEMS.filter((i) => i.tags.includes("popular"));
  console.log(`Wrote ${DATA_PATH}`);
  console.log(`Total menu items: ${MENU_ITEMS.length}`);
  console.log(`Categories: ${MENU_CATEGORIES.length}`);
  console.log(`Popular-tagged items: ${popularTagged.length}`);
  console.log(`Gallery entries preserved: ${gallery.length}`);
  console.log(`Reviews preserved: ${reviews.length}`);
}

main();
