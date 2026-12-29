require("dotenv").config();
const { getDb } = require("./database");
const { sha1Hash } = require("../utils/hash");
const { slugify } = require("../utils/helpers");

const MOODS = [
  {
    name: "Calm",
    slug: "calm",
    tagline: "Soft tones. Quiet confidence.",
    description: "Muted sage, dusty lavender, sand-taupe, and airy clear finishes made for slow mornings and clutter-free desks.",
    bg_color: "#E9F2EA",
    text_color: "#224034",
    accent_color: "#6FA388",
    icon: "leaf",
    sort_order: 1
  },
  {
    name: "Bold",
    slug: "bold",
    tagline: "Main-character energy only.",
    description: "Electric lime, deep plum, and high-voltage coral blocks designed to turn every coffee-table placement into a statement.",
    bg_color: "#3B1C5A",
    text_color: "#FFF8F0",
    accent_color: "#C8F560",
    icon: "bolt",
    sort_order: 2
  },
  {
    name: "Cute",
    slug: "cute",
    tagline: "Sweet prints, zero cringe.",
    description: "Original painted daisies, pastel wavy edges, peach confetti, and playful charm that lifts your mood every unlock.",
    bg_color: "#FFE8E5",
    text_color: "#6B2030",
    accent_color: "#FF6B5E",
    icon: "sparkle",
    sort_order: 3
  },
  {
    name: "Minimal",
    slug: "minimal",
    tagline: "Clean lines. Pure feel.",
    description: "Featherlight velvety mattes, precision camera rings, and slim vegan leather silhouettes with zero visual noise.",
    bg_color: "#F3ECF8",
    text_color: "#3B1C5A",
    accent_color: "#542B7D",
    icon: "circle",
    sort_order: 4
  },
  {
    name: "Retro",
    slug: "retro",
    tagline: "Throwback warmth, modern grip.",
    description: "Warped checkerboards, terracotta-plum stitches, brass snap details, and 70s editorial palettes reimagined for today's cameras.",
    bg_color: "#C8F560",
    text_color: "#3B1C5A",
    accent_color: "#FF6B5E",
    icon: "wave",
    sort_order: 5
  }
];

const BRAND_MODELS = [
  {
    brand: "Apple",
    models: [
      { name: "iPhone 16 Pro Max", year: 2024, cutout: "triple-square" },
      { name: "iPhone 16 Pro", year: 2024, cutout: "triple-square" },
      { name: "iPhone 16", year: 2024, cutout: "vertical-pill" },
      { name: "iPhone 15 Pro", year: 2023, cutout: "triple-square" },
      { name: "iPhone 15", year: 2023, cutout: "dual-diagonal" }
    ]
  },
  {
    brand: "Samsung",
    models: [
      { name: "Galaxy S25 Ultra", year: 2025, cutout: "ring-cluster" },
      { name: "Galaxy S24 Ultra", year: 2024, cutout: "ring-cluster" },
      { name: "Galaxy S24", year: 2024, cutout: "ring-cluster" },
      { name: "Galaxy A55 5G", year: 2024, cutout: "ring-cluster" },
      { name: "Galaxy S23 FE", year: 2023, cutout: "ring-cluster" }
    ]
  },
  {
    brand: "OnePlus",
    models: [
      { name: "OnePlus 13", year: 2025, cutout: "ring-cluster" },
      { name: "OnePlus 12", year: 2024, cutout: "ring-cluster" },
      { name: "OnePlus 12R", year: 2024, cutout: "ring-cluster" },
      { name: "OnePlus Nord 4", year: 2024, cutout: "vertical-pill" }
    ]
  },
  {
    brand: "Xiaomi",
    models: [
      { name: "Xiaomi 14", year: 2024, cutout: "triple-square" },
      { name: "Redmi Note 14 Pro+", year: 2024, cutout: "triple-square" },
      { name: "Redmi Note 13 Pro", year: 2024, cutout: "triple-square" },
      { name: "Redmi 13C 5G", year: 2023, cutout: "dual-diagonal" }
    ]
  },
  {
    brand: "Realme",
    models: [
      { name: "Realme GT 6", year: 2024, cutout: "triple-square" },
      { name: "Realme 13 Pro+", year: 2024, cutout: "ring-cluster" },
      { name: "Realme Narzo 70 Pro", year: 2024, cutout: "ring-cluster" },
      { name: "Realme P1 5G", year: 2024, cutout: "ring-cluster" }
    ]
  },
  {
    brand: "Vivo",
    models: [
      { name: "Vivo X200 Pro", year: 2024, cutout: "ring-cluster" },
      { name: "Vivo V40 Pro", year: 2024, cutout: "vertical-pill" },
      { name: "Vivo V30", year: 2024, cutout: "vertical-pill" },
      { name: "Vivo T3 5G", year: 2024, cutout: "vertical-pill" }
    ]
  },
  {
    brand: "Oppo",
    models: [
      { name: "Oppo Find X8", year: 2024, cutout: "ring-cluster" },
      { name: "Oppo Reno 12 Pro", year: 2024, cutout: "vertical-pill" },
      { name: "Oppo F27 Pro+", year: 2024, cutout: "ring-cluster" },
      { name: "Oppo A3 Pro", year: 2024, cutout: "dual-diagonal" }
    ]
  },
  {
    brand: "Motorola",
    models: [
      { name: "Motorola Edge 50 Ultra", year: 2024, cutout: "triple-square" },
      { name: "Motorola Edge 50 Pro", year: 2024, cutout: "triple-square" },
      { name: "Moto G85 5G", year: 2024, cutout: "dual-diagonal" },
      { name: "Moto G64 5G", year: 2024, cutout: "dual-diagonal" }
    ]
  },
  {
    brand: "Google Pixel",
    models: [
      { name: "Pixel 9 Pro", year: 2024, cutout: "visor-bar" },
      { name: "Pixel 9", year: 2024, cutout: "visor-bar" },
      { name: "Pixel 8a", year: 2024, cutout: "visor-bar" },
      { name: "Pixel 8", year: 2023, cutout: "visor-bar" }
    ]
  },
  {
    brand: "Nothing",
    models: [
      { name: "Nothing Phone (2a)", year: 2024, cutout: "glyph-dual" },
      { name: "Nothing Phone (2)", year: 2023, cutout: "vertical-pill" },
      { name: "Nothing Phone (1)", year: 2022, cutout: "vertical-pill" },
      { name: "CMF Phone 1", year: 2024, cutout: "vertical-pill" }
    ]
  }
];

// Shared studio photo library — honest representative imagery reused across matching finishes
const IMG = {
  siliconeCalm: "/images/products/case-silicone-calm.png",
  siliconeBold: "/images/products/case-silicone-bold.png",
  clearCute: "/images/products/case-clear-cute.png",
  clearMinimal: "/images/products/case-clear-minimal.png",
  matteBold: "/images/products/case-matte-bold.png",
  matteMinimal: "/images/products/case-matte-minimal.png",
  leatherCalm: "/images/products/case-leather-calm.png",
  leatherRetro: "/images/products/case-leather-retro.png",
  walletMinimal: "/images/products/case-wallet-minimal.png",
  walletRetro: "/images/products/case-wallet-retro.png",
  ruggedBold: "/images/products/case-rugged-bold.png",
  retroChecker: "/images/products/case-retro-checker.png",
  cutePastel: "/images/products/case-cute-pastel.png",
  altCamera: "/images/products/alt-camera-edge.png",
  altFlatlay: "/images/products/alt-flatlay-lifestyle.png",
  altInterior: "/images/products/alt-leather-interior.png",
  altRugged: "/images/products/alt-rugged-grip.png"
};

// 54 curated original demo products across ALL 6 types, ALL 5 moods, and ALL 10 brands
const PRODUCT_SEED = [
  // === SILICONE (9) ===
  ["SHV-SIL-01", "Sage Mist Cloud Silicone", "silicone", "calm", "Apple", "iPhone 16", "dual-diagonal", 549, 799, 34, "Sage & Lavender", "#C9DCCB", "#E6DCF0", "Liquid Silicone + Microfiber Lining", "Silky Matte", "Raised Edge & Camera Bezel", IMG.siliconeCalm, IMG.altCamera, 1],
  ["SHV-SIL-02", "Volt Plum Wave Silicone", "silicone", "bold", "Apple", "iPhone 16 Pro", "triple-square", 599, 849, 28, "Lime & Deep Plum", "#C8F560", "#3B1C5A", "Soft-Touch Silicone", "Tactile Wave Grip", "Raised Edge & Cushioned Sides", IMG.siliconeBold, IMG.altCamera, 1],
  ["SHV-SIL-03", "Buttercream Scallop Silicone", "silicone", "cute", "Samsung", "Galaxy S24", "ring-cluster", 579, 799, 41, "Butter & Coral", "#FFE5B4", "#FF6B5E", "Soft Liquid Silicone", "Soft Cushioned", "Everyday Edge Protection", IMG.cutePastel, IMG.altFlatlay, 1],
  ["SHV-SIL-04", "Chalk Lilac Minimal Silicone", "silicone", "minimal", "OnePlus", "OnePlus 13", "ring-cluster", 499, 699, 52, "Chalk Lilac", "#EAE2F2", "#3B1C5A", "Liquid Silicone", "Soft-Touch Matte", "Everyday Edge Protection", IMG.siliconeCalm, IMG.altCamera, 0],
  ["SHV-SIL-05", "Disco Lime Bumper Silicone", "silicone", "retro", "Google Pixel", "Pixel 9", "visor-bar", 549, 799, 19, "Electric Lime", "#C8F560", "#FF6B5E", "Dual-Mold Silicone", "Satin Grip", "Raised Edge & Camera Bezel", IMG.siliconeBold, IMG.altFlatlay, 0],
  ["SHV-SIL-06", "Eucalyptus Calm Silicone", "silicone", "calm", "Xiaomi", "Redmi Note 14 Pro+", "triple-square", 449, 649, 45, "Eucalyptus", "#D2E3D4", "#8DB596", "Liquid Silicone", "Soft Velvet", "Everyday Edge Protection", IMG.siliconeCalm, IMG.altCamera, 0],
  ["SHV-SIL-07", "Peach Fizz Wavy Silicone", "silicone", "cute", "Realme", "Realme 13 Pro+", "ring-cluster", 469, 699, 30, "Peach Sorbet", "#FFD5CA", "#FF6B5E", "Wavy Mold Silicone", "Soft Touch", "Everyday Edge Protection", IMG.cutePastel, IMG.altFlatlay, 0],
  ["SHV-SIL-08", "Coral Pulse Grip Silicone", "silicone", "bold", "Vivo", "Vivo V40 Pro", "vertical-pill", 499, 749, 24, "Coral & Plum", "#FF6B5E", "#3B1C5A", "Liquid Silicone", "Micro-Grip", "Raised Edge & Camera Bezel", IMG.siliconeBold, IMG.altCamera, 0],
  ["SHV-SIL-09", "Oatmilk Quiet Silicone", "silicone", "minimal", "Nothing", "Nothing Phone (2a)", "glyph-dual", 499, 699, 26, "Warm Oat", "#F1E6D6", "#BFA995", "Liquid Silicone", "Clean Matte", "Everyday Edge Protection", IMG.siliconeCalm, IMG.altCamera, 0],

  // === CLEAR (9) ===
  ["SHV-CLR-01", "Pressed Daisy Confetti Clear", "clear", "cute", "Apple", "iPhone 15", "dual-diagonal", 499, 699, 48, "Clear & Daisy Coral", "#FFF8F0", "#FF6B5E", "Clear Flexible TPU", "Crystal Gloss", "Cushioned Bumper Corners", IMG.clearCute, IMG.altFlatlay, 1],
  ["SHV-CLR-02", "Frost Rim Crystal Clear", "clear", "minimal", "Nothing", "Nothing Phone (2)", "vertical-pill", 449, 649, 60, "Frosted Plum Rim", "#F4EFF9", "#7C5DA3", "Clear PC Back + TPU Frame", "Clear Gloss", "Raised Edge & Camera Bezel", IMG.clearMinimal, IMG.altCamera, 1],
  ["SHV-CLR-03", "Dewdrop Hybrid Clear", "clear", "calm", "Samsung", "Galaxy S24 Ultra", "ring-cluster", 529, 749, 39, "Pure Dew", "#F0F6F2", "#9CC1AE", "Hard PC Back + Soft Edge", "Micro-Dot Clear", "Raised Edge & Camera Bezel", IMG.clearMinimal, IMG.altCamera, 0],
  ["SHV-CLR-04", "Electric Rim Prism Clear", "clear", "bold", "OnePlus", "OnePlus 12R", "ring-cluster", 499, 699, 22, "Clear & Lime Edge", "#EEFCC8", "#3B1C5A", "Clear TPU Bumper", "High-Clarity Gloss", "Cushioned Bumper Corners", IMG.clearMinimal, IMG.altRugged, 0],
  ["SHV-CLR-05", "Sunburst Checker Clear", "clear", "retro", "Oppo", "Oppo Reno 12 Pro", "vertical-pill", 479, 699, 31, "Clear & Terracotta", "#FFE6D8", "#FF6B5E", "Printed Hybrid PC", "Glossy Finish", "Everyday Edge Protection", IMG.retroChecker, IMG.altFlatlay, 0],
  ["SHV-CLR-06", "Wildflower Sparkle Clear", "clear", "cute", "Motorola", "Moto G85 5G", "dual-diagonal", 429, 599, 44, "Petal Clear", "#FFF1EE", "#FF8F83", "Flexible Clear TPU", "Glossy", "Everyday Edge Protection", IMG.clearCute, IMG.altFlatlay, 0],
  ["SHV-CLR-07", "AirFrame Minimal Clear", "clear", "minimal", "Google Pixel", "Pixel 8a", "visor-bar", 449, 649, 35, "Crystal Ice", "#F5F2FB", "#C7B8DE", "Hybrid PC + TPU", "Clear Finish", "Raised Edge & Camera Bezel", IMG.clearMinimal, IMG.altCamera, 0],
  ["SHV-CLR-08", "Calm Cloud Transparent", "clear", "calm", "Xiaomi", "Xiaomi 14", "triple-square", 459, 649, 29, "Soft Cloud", "#EEF4F2", "#7D9E8E", "Clear TPU", "Airy Matte Rim", "Everyday Edge Protection", IMG.clearMinimal, IMG.altCamera, 0],
  ["SHV-CLR-09", "Berry Pop Edge Clear", "clear", "bold", "Realme", "Realme GT 6", "triple-square", 479, 699, 18, "Clear & Plum Berry", "#EFE8F6", "#FF6B5E", "PC Back + Raised Lip", "Gloss Frame", "Raised Edge & Camera Bezel", IMG.clearCute, IMG.altFlatlay, 0],

  // === MATTE (9) ===
  ["SHV-MAT-01", "Swirl Pop Hard Matte", "matte", "bold", "Apple", "iPhone 16 Pro Max", "triple-square", 649, 949, 33, "Coral, Plum & Lime", "#FF6B5E", "#3B1C5A", "Hard Polycarbonate", "Velvet Matte", "Raised Edge & Camera Bezel", IMG.matteBold, IMG.altFlatlay, 1],
  ["SHV-MAT-02", "Deep Plum Velvet Matte", "matte", "minimal", "Samsung", "Galaxy S25 Ultra", "ring-cluster", 599, 899, 46, "Deep Plum", "#3B1C5A", "#542B7D", "Slim Hard PC + Matte Ring", "Ultra-Matte Silk", "Raised Edge & Camera Bezel", IMG.matteMinimal, IMG.altCamera, 1],
  ["SHV-MAT-03", "Warped Checker Groovy Matte", "matte", "retro", "OnePlus", "OnePlus 12", "ring-cluster", 579, 849, 27, "Cream, Coral & Plum", "#FFF8F0", "#3B1C5A", "Polycarbonate Shell", "Satin Retro Matte", "Raised Edge & Camera Bezel", IMG.retroChecker, IMG.altFlatlay, 1],
  ["SHV-MAT-04", "Sage Linen Soft Matte", "matte", "calm", "Google Pixel", "Pixel 9 Pro", "visor-bar", 569, 799, 38, "Muted Sage", "#DCE7DD", "#527A63", "Lightweight PC", "Soft Chalk Matte", "Everyday Edge Protection", IMG.siliconeCalm, IMG.altCamera, 0],
  ["SHV-MAT-05", "Blush Petal Matte", "matte", "cute", "Vivo", "Vivo V30", "vertical-pill", 499, 729, 40, "Blush & Lilac", "#FDE0DC", "#B695C0", "Polycarbonate Shell", "Peach-Skin Matte", "Everyday Edge Protection", IMG.cutePastel, IMG.altFlatlay, 0],
  ["SHV-MAT-06", "Obsidian Plum Slim Matte", "matte", "minimal", "Oppo", "Oppo Find X8", "ring-cluster", 549, 799, 25, "Obsidian Plum", "#2B1443", "#5A3380", "Slim Matte PC", "Smooth Matte", "Everyday Edge Protection", IMG.matteMinimal, IMG.altCamera, 0],
  ["SHV-MAT-07", "Mid-Century Arch Matte", "matte", "retro", "Motorola", "Motorola Edge 50 Pro", "triple-square", 549, 799, 21, "Terracotta & Lime", "#FF6B5E", "#C8F560", "Rigid PC Shell", "Soft Satin Matte", "Raised Edge & Camera Bezel", IMG.matteBold, IMG.altFlatlay, 0],
  ["SHV-MAT-08", "Abstract Neon Riot Matte", "matte", "bold", "Xiaomi", "Redmi Note 13 Pro", "triple-square", 469, 699, 37, "Electric Plum", "#3B1C5A", "#C8F560", "Hard PC + Soft Bumper", "Soft Matte", "Raised Edge & Camera Bezel", IMG.matteBold, IMG.altCamera, 0],
  ["SHV-MAT-09", "Quiet Lavender Matte", "matte", "calm", "Nothing", "CMF Phone 1", "vertical-pill", 479, 699, 32, "Dusty Lavender", "#E3DAF0", "#6B4E8E", "Matte Polycarbonate", "Powdery Matte", "Everyday Edge Protection", IMG.matteMinimal, IMG.altCamera, 0],

  // === LEATHER-LOOK (9) ===
  ["SHV-LTH-01", "Sand Dune Vegan Leather", "leather-look", "calm", "Apple", "iPhone 15 Pro", "triple-square", 799, 1199, 29, "Warm Sand Taupe", "#E7D5C3", "#8E735B", "Pebbled PU Leather-Look", "Fine Grain Stitch", "Raised Camera Bezel", IMG.leatherCalm, IMG.altInterior, 1],
  ["SHV-LTH-02", "Terracotta Plum Stitch Leather", "leather-look", "retro", "Samsung", "Galaxy S24 Ultra", "ring-cluster", 849, 1299, 23, "Terracotta & Plum", "#FF6B5E", "#3B1C5A", "Two-Tone PU Leather-Look", "Heritage Grain", "Raised Edge & Camera Bezel", IMG.leatherRetro, IMG.altInterior, 1],
  ["SHV-LTH-03", "Espresso Minimal Grain Leather", "leather-look", "minimal", "OnePlus", "OnePlus 13", "ring-cluster", 749, 1099, 31, "Plum Espresso", "#3B1C5A", "#68425E", "Smooth PU Leather-Look", "Satin Pebble", "Raised Edge & Camera Bezel", IMG.matteMinimal, IMG.altInterior, 0],
  ["SHV-LTH-04", "Rosette Blush Vegan Leather", "leather-look", "cute", "Oppo", "Oppo F27 Pro+", "ring-cluster", 699, 999, 20, "Rose Coral", "#F7C5BF", "#D95D52", "Soft PU Leather-Look", "Silky Grain", "Everyday Edge Protection", IMG.leatherRetro, IMG.altFlatlay, 0],
  ["SHV-LTH-05", "Colorblock Coral Leather", "leather-look", "bold", "Google Pixel", "Pixel 9", "visor-bar", 799, 1199, 17, "Coral & Deep Plum", "#FF6B5E", "#3B1C5A", "Dual-Stitch PU Leather-Look", "Matte Pebble", "Raised Edge & Camera Bezel", IMG.leatherRetro, IMG.altInterior, 0],
  ["SHV-LTH-06", "Dune Pebble Luxe Leather", "leather-look", "calm", "Vivo", "Vivo X200 Pro", "ring-cluster", 799, 1149, 16, "Oat Sand", "#EBDDD0", "#9E8267", "PU Leather-Look", "Soft Grain", "Raised Edge & Camera Bezel", IMG.leatherCalm, IMG.altInterior, 0],
  ["SHV-LTH-07", "Vintage Saddle Trim Leather", "leather-look", "retro", "Motorola", "Motorola Edge 50 Ultra", "triple-square", 749, 1099, 14, "Saddle & Coral", "#C87D55", "#FF6B5E", "Textured PU Leather-Look", "Brass-Tone Accent", "Raised Edge & Camera Bezel", IMG.leatherRetro, IMG.altInterior, 0],
  ["SHV-LTH-08", "Studio Plum Classic Leather", "leather-look", "minimal", "Apple", "iPhone 16 Pro", "triple-square", 849, 1249, 28, "Royal Plum", "#3B1C5A", "#27113E", "PU Leather-Look + Soft Lining", "Fine Grain", "Raised Edge & Camera Bezel", IMG.leatherCalm, IMG.altInterior, 0],
  ["SHV-LTH-09", "Pistachio Cream Leather", "leather-look", "calm", "Realme", "Realme Narzo 70 Pro", "ring-cluster", 649, 949, 22, "Sage Cream", "#DCE5D2", "#7C9878", "Pebbled PU Leather-Look", "Soft Satin", "Everyday Edge Protection", IMG.leatherCalm, IMG.altInterior, 0],

  // === WALLET (9) ===
  ["SHV-WAL-01", "Plum Suede Flip Wallet", "wallet", "minimal", "Apple", "iPhone 16 Pro Max", "triple-square", 999, 1499, 18, "Deep Plum & Cream", "#3B1C5A", "#FFF8F0", "PU Leather-Look + 3 Card Slots", "Magnetic Clasp", "Full-Wrap Folio Cover", IMG.walletMinimal, IMG.altInterior, 1],
  ["SHV-WAL-02", "Saddle Snap Pocket Wallet", "wallet", "retro", "Samsung", "Galaxy A55 5G", "ring-cluster", 899, 1349, 24, "Saddle Tan & Coral", "#B86E4B", "#FF6B5E", "Stitched PU + Hidden Slot", "Brass-Tone Snap", "Full-Wrap Edge Cover", IMG.walletRetro, IMG.altInterior, 0],
  ["SHV-WAL-03", "Quiet Taupe Folio Wallet", "wallet", "calm", "OnePlus", "OnePlus Nord 4", "vertical-pill", 849, 1249, 20, "Sand Taupe", "#DFCBB7", "#7D6652", "PU Leather-Look Folio", "Fold Stand", "Full-Wrap Folio Cover", IMG.walletMinimal, IMG.altInterior, 0],
  ["SHV-WAL-04", "Cherry Pop Card Wallet", "wallet", "bold", "Xiaomi", "Redmi 13C 5G", "dual-diagonal", 749, 1099, 26, "Coral & Plum", "#FF6B5E", "#3B1C5A", "TPU Shell + Snap Pouch", "Matte Pebble", "Wrapped Bumper Frame", IMG.walletRetro, IMG.altInterior, 0],
  ["SHV-WAL-05", "Peach Stitch Mini Wallet", "wallet", "cute", "Realme", "Realme P1 5G", "ring-cluster", 779, 1149, 19, "Peach & Cream", "#FFD4C8", "#FF6B5E", "PU Leather-Look + Wrist Loop", "Soft Stitch", "Full-Wrap Folio Cover", IMG.walletMinimal, IMG.altFlatlay, 0],
  ["SHV-WAL-06", "Executive Plum Card Case", "wallet", "minimal", "Google Pixel", "Pixel 8", "visor-bar", 949, 1399, 15, "Slate Plum", "#3B1C5A", "#4F346B", "Structured PU Leather-Look", "Slim 2-Card Slot", "Full-Wrap Edge Cover", IMG.walletMinimal, IMG.altInterior, 0],
  ["SHV-WAL-07", "Vinyl Diner Retro Wallet", "wallet", "retro", "Oppo", "Oppo A3 Pro", "dual-diagonal", 829, 1199, 12, "Saddle & Lime Trim", "#B56F4A", "#C8F560", "Corduroy-Feel PU", "Magnetic Flap", "Full-Wrap Folio Cover", IMG.walletRetro, IMG.altInterior, 0],
  ["SHV-WAL-08", "Botanical Neutral Folio", "wallet", "calm", "Vivo", "Vivo T3 5G", "vertical-pill", 799, 1149, 21, "Warm Cream & Sage", "#EEE8DF", "#6A8A76", "Pebbled PU + Soft Lining", "Slim Fold", "Full-Wrap Folio Cover", IMG.walletMinimal, IMG.altInterior, 0],
  ["SHV-WAL-09", "Metro Zip Bold Wallet", "wallet", "bold", "Motorola", "Moto G64 5G", "dual-diagonal", 849, 1249, 11, "Deep Plum & Lime", "#3B1C5A", "#C8F560", "Structured PU + Card Pocket", "Snap Clasp", "Wrapped Bumper Frame", IMG.walletRetro, IMG.altInterior, 0],

  // === RUGGED (9) ===
  ["SHV-RUG-01", "Volt Shield Dual-Armor Rugged", "rugged", "bold", "Samsung", "Galaxy S25 Ultra", "ring-cluster", 899, 1299, 32, "Plum & Electric Lime", "#3B1C5A", "#C8F560", "Dual-Layer PC + Corner TPU", "Ridged Grip", "Reinforced Dual-Layer Shell", IMG.ruggedBold, IMG.altRugged, 1],
  ["SHV-RUG-02", "Trail Plum Bumper Rugged", "rugged", "minimal", "Apple", "iPhone 16 Pro", "triple-square", 849, 1249, 27, "Matte Plum Core", "#3B1C5A", "#27113E", "Rigid PC + Cushioned Corners", "Matte Grip", "Reinforced Dual-Layer Shell", IMG.ruggedBold, IMG.altRugged, 0],
  ["SHV-RUG-03", "Moss Shield Calm Rugged", "rugged", "calm", "OnePlus", "OnePlus 13", "ring-cluster", 799, 1199, 23, "Muted Moss & Slate", "#5F7868", "#2B3A33", "TPU Bumper + Hard Shell", "Soft Ribbed Grip", "Reinforced Bumper Frame", IMG.ruggedBold, IMG.altRugged, 0],
  ["SHV-RUG-04", "Arcade Bumper Retro Rugged", "rugged", "retro", "Nothing", "Nothing Phone (2a)", "glyph-dual", 799, 1149, 19, "Coral & Plum Armor", "#FF6B5E", "#3B1C5A", "TPU Frame + PC Plate", "Grooved Grip", "Reinforced Bumper Frame", IMG.retroChecker, IMG.altRugged, 0],
  ["SHV-RUG-05", "Bubblegum Guard Rugged", "rugged", "cute", "Samsung", "Galaxy S23 FE", "ring-cluster", 749, 1099, 25, "Coral Pastel Armor", "#FF9A8F", "#3B1C5A", "Soft Bumper + PC Back", "Cushioned Grip", "Reinforced Bumper Frame", IMG.cutePastel, IMG.altRugged, 0],
  ["SHV-RUG-06", "Monsoon Grip Tactical Rugged", "rugged", "bold", "Xiaomi", "Redmi Note 14 Pro+", "triple-square", 699, 999, 36, "Deep Plum & Lime", "#3B1C5A", "#C8F560", "Textured TPU + PC", "Textured Grip", "Reinforced Dual-Layer Shell", IMG.ruggedBold, IMG.altRugged, 0],
  ["SHV-RUG-07", "Summit Core Minimal Rugged", "rugged", "minimal", "Google Pixel", "Pixel 9 Pro", "visor-bar", 849, 1249, 18, "Graphite Plum", "#37214C", "#654784", "Rigid PC + Raised Rim", "Clean Ribbed", "Reinforced Dual-Layer Shell", IMG.ruggedBold, IMG.altRugged, 0],
  ["SHV-RUG-08", "Trek Sand Tough Rugged", "rugged", "calm", "Realme", "Realme GT 6", "triple-square", 699, 1049, 22, "Warm Taupe & Plum", "#C9B7A6", "#3B1C5A", "Double-Wall TPU", "Sandstone Grip", "Reinforced Bumper Frame", IMG.ruggedBold, IMG.altRugged, 0],
  ["SHV-RUG-09", "Canyon Pop Shock Rugged", "rugged", "retro", "Oppo", "Oppo Find X8", "ring-cluster", 779, 1149, 15, "Terracotta & Lime", "#E06354", "#C8F560", "Reinforced Bumper PC", "Ribbed Matte", "Reinforced Bumper Frame", IMG.ruggedBold, IMG.altRugged, 0]
];

const BLOG_SEED = [
  {
    title: "Shop by Mood: How to Pick a Phone Case That Actually Matches Your Vibe",
    slug: "shop-by-mood-phone-case-guide-india",
    excerpt: "Your phone is in your hand 100+ times a day. Here's how Calm, Bold, Cute, Minimal, and Retro finishes change the feel of every unlock.",
    category: "Mood Guide",
    tags: "mood,style,minimal,retro,bold,cute,calm",
    cover_image: "/images/blog/blog-mood-guide.png",
    swatch_a: "#3B1C5A",
    swatch_b: "#C8F560",
    read_time_minutes: 4,
    meta_title: "Shop by Mood: Pick the Best Phone Case Vibe | Shravora",
    meta_description: "Discover Shravora's mood-first guide to choosing Calm, Bold, Cute, Minimal, or Retro phone cases in India.",
    content: `<p>Most people shop for phone cases by scrolling endlessly through random prints until they settle for plain black. At <strong>Shravora</strong>, we flipped the process: pick your <em>mood</em> first, then match your phone model and protection level.</p>
<h2>1. Calm — Quiet Colours for Busy Days</h2>
<p>Think muted sage, dusty lavender, oat sand, and clear dewdrop edges. Calm cases pair effortlessly with neutral office outfits and never scream for attention on your desk during a video call.</p>
<h2>2. Bold — Main-Character Energy</h2>
<p>Deep plum meeting electric lime or geometric coral swirls instantly energises even a quick metro commute. Pair Bold prints with our rugged bumpers if you love taking weekend trips and concerts.</p>
<h2>3. Cute — Playful Without the Clutter</h2>
<p>Original painted daisies, scalloped pastel bumpers, and soft peach confetti give you joy without heavy plastic charms that snag in your jeans pocket.</p>
<h2>4. Minimal — Pure Material Craft</h2>
<p>Velvety anti-fingerprint matte polycarbonate, slim vegan leather-look backs, and frosted-rim clears celebrate your phone's silhouette while adding everyday grip.</p>
<h2>5. Retro — Warm Nostalgia, Modern Cutouts</h2>
<p>Warped checkerboards, terracotta-plum stitching, and brass-inspired camera rings bring back vintage charm engineered around today's oversized multi-lens camera islands.</p>
<p>Ready to try it? Head to our <a href="/shop">Shop</a> and filter by mood + your exact brand and model.</p>`
  },
  {
    title: "Silicone vs Matte vs Rugged vs Leather-Look: Which Case Lasts Longest in India?",
    slug: "silicone-vs-matte-vs-rugged-vs-leather-look-india",
    excerpt: "Humidity, monsoon pockets, and concrete drops test every case differently. Compare all 6 Shravora materials before you buy.",
    category: "Buying Guide",
    tags: "silicone,matte,rugged,leather-look,wallet,clear",
    cover_image: "/images/blog/blog-material-compare.png",
    swatch_a: "#FF6B5E",
    swatch_b: "#FFF8F0",
    read_time_minutes: 5,
    meta_title: "Silicone vs Matte vs Rugged Phone Cases in India | Shravora",
    meta_description: "Compare silicone, clear, matte, leather-look, wallet, and rugged phone cases for Indian weather, grip, and drop protection.",
    content: `<p>Indian summers, humid monsoons, and crowded daily commutes are tough on phone covers. Here is an honest breakdown of how each Shravora case type performs in real life.</p>
<h2>Liquid Silicone</h2>
<p>Unbeatable cloud-soft grip and great shock absorption for daily drops from desk or pocket height. Our microfiber inner lining stops tiny dust grains from scratching your phone's glass back.</p>
<h2>Anti-Yellow Clear TPU + PC</h2>
<p>Best when you love your phone's original finish or Glyph lights (hello Nothing Phone users!). Look for hybrid polycarbonate backs paired with UV-stabilised edges to stay clearer for longer.</p>
<h2>Velvet Matte Polycarbonate</h2>
<p>The top pick for anyone annoyed by oily fingerprints in warm weather. Ultra-slim, pocket-friendly, and ideal for crisp bold artwork or deep solid plum tones.</p>
<h2>Vegan Leather-Look</h2>
<p>Pebbled PU gives timeless elegance without animal leather. It handles light splashes easily and looks sharper than silicone for meetings, dinners, and festive fits.</p>
<h2>Wallet &amp; Folio Cases</h2>
<p>Carry your metro card, ID, and one emergency note alongside 360-degree screen wrap protection. Perfect for light pockets.</p>
<h2>Dual-Layer Rugged Armor</h2>
<p>Built with reinforced bumper corners and ridged side grips for bulkier, everyday peace of mind during commutes and outdoor trips.</p>`
  },
  {
    title: "Camera Cutout Accuracy Explained: Why Every Model Needs a Precision Fit",
    slug: "camera-cutout-accuracy-guide",
    excerpt: "Dual diagonal, triple square, visor bar, or floating rings — why generic cases ruin flash photos and how Shravora labels representative photos honestly.",
    category: "Fit & Tech",
    tags: "camera-cutout,apple,samsung,pixel,nothing,oneplus",
    cover_image: "/images/blog/blog-camera-fit.png",
    swatch_a: "#EFE8F6",
    swatch_b: "#3B1C5A",
    read_time_minutes: 4,
    meta_title: "Phone Case Camera Cutout Guide | Exact Model Fit | Shravora",
    meta_description: "Learn how camera cutouts differ across iPhone, Samsung Galaxy, Pixel, OnePlus, and Nothing models — and why representative images matter.",
    content: `<p>Ever bought a phone cover online only to discover the camera cutout was too tight or caused weird halo glare during night flash shots? Camera bump geometry changes drastically between brands — and even between generations of the same series.</p>
<h2>The 6 Major Cutout Families</h2>
<ul>
  <li><strong>Dual-Lens Diagonal:</strong> Iconic on iPhone 15 and select budget 5G models.</li>
  <li><strong>Triple-Lens Square Island:</strong> Classic on Pro iPhones, Xiaomi 14, and Motorola Edge 50 series.</li>
  <li><strong>Floating Ring Cluster:</strong> Precision individual rings for Samsung Galaxy S24/S25 Ultra and OnePlus 12/13.</li>
  <li><strong>Vertical Pill / Stacked Lenses:</strong> Seen on iPhone 16, OnePlus Nord 4, Vivo V40 Pro, and Oppo Reno 12 Pro.</li>
  <li><strong>Horizontal Visor Bar:</strong> Signature Google Pixel 8/9 bridge design.</li>
  <li><strong>Centered Dual-Lens Module:</strong> Tailored for Nothing Phone (2a) to keep the rear Glyph aesthetic clear.</li>
</ul>
<h2>Our Honest Photo Promise</h2>
<p>Instead of photoshopping misleading cutouts onto a single template, Shravora clearly marks design previews as <strong>Representative Image</strong>. When you select your exact brand and model on the product page, your order is fulfilled with the matching precision mould for that specific phone.</p>`
  },
  {
    title: "5 Easy Habits to Keep Your Clear & Silicone Phone Cases Looking Brand New",
    slug: "clean-clear-and-silicone-phone-cases-tips",
    excerpt: "Skip harsh bleach and alcohol wipes. Use these gentle 3-minute home cleaning routines that actually protect coatings and colours.",
    category: "Care Tips",
    tags: "care,cleaning,clear,silicone,maintenance",
    cover_image: "/images/blog/blog-care-tips.png",
    swatch_a: "#D9ECDE",
    swatch_b: "#3B1C5A",
    read_time_minutes: 3,
    meta_title: "How to Clean Clear & Silicone Phone Cases | Shravora",
    meta_description: "5 simple, safe ways to clean silicone, clear TPU, matte, and vegan leather-look phone cases at home in India.",
    content: `<p>Your phone case collects pocket lint, sunscreen, chai splashes, and city dust every single day. The good news: a quick weekly wipe keeps colours vibrant without damaging protective coatings.</p>
<h2>1. Lukewarm Water + Mild Dish Soap</h2>
<p>Remove your phone first! Soak silicone and clear cases in lukewarm soapy water for 5 minutes, gently brush along the speaker and camera cutouts with a soft toothbrush, rinse, and air dry completely.</p>
<h2>2. Skip Harsh Nail-Polish Remover</h2>
<p>Acetone and strong solvents eat straight through matte UV coatings and vegan leather grain. Stick to a damp microfiber cloth.</p>
<h2>3. Dry the Microfiber Lining</h2>
<p>If water gets inside a silicone case, blot it gently and let it rest open for at least 30 minutes before snapping your phone back in.</p>
<h2>4. Avoid Direct Afternoon Dashboard Sun</h2>
<p>UV heat accelerates TPU yellowing faster than anything else. Tuck your phone into a shaded bag or pocket instead of leaving it on a sunny car dashboard.</p>
<h2>5. Rotate Two Moods</h2>
<p>Swapping between a weekday Minimal case and a weekend Bold or Cute case naturally doubles the lifespan of both — and keeps your desk feeling fresh.</p>`
  },
  {
    title: "Top Phone Models in India (2025–2026) & Their Best Everyday Case Pairings",
    slug: "top-phone-models-india-case-pairings",
    excerpt: "From iPhone 16 Pro and Galaxy S25 Ultra to OnePlus 13, Pixel 9, and Nothing Phone (2a) — match your handset with its smartest Shravora cover.",
    category: "Trending",
    tags: "india,iphone-16,galaxy-s25,oneplus-13,pixel-9,nothing-2a",
    cover_image: "/images/blog/blog-top-phones.png",
    swatch_a: "#C8F560",
    swatch_b: "#3B1C5A",
    read_time_minutes: 5,
    meta_title: "Best Phone Case Pairings for Top Phones in India | Shravora",
    meta_description: "Find the ideal case style for iPhone 16, Samsung Galaxy S25 Ultra, OnePlus 13, Pixel 9, Xiaomi 14, Realme, Vivo, Oppo, Moto & Nothing.",
    content: `<p>India's smartphone scene has never been more diverse — flagship camera powerhouses, ultra-slim 5G mid-rangers, and transparent Glyph icons all share the same café tables. Here are our favourite pairings:</p>
<ul>
  <li><strong>iPhone 16 / 16 Pro Max:</strong> Pair the vertical pill iPhone 16 with <em>Sage Mist Cloud Silicone</em>, or dress the Pro Max in <em>Swirl Pop Hard Matte</em>.</li>
  <li><strong>Samsung Galaxy S25 Ultra:</strong> Show off those floating rings with <em>Deep Plum Velvet Matte</em> or armour up with <em>Volt Shield Dual-Armor Rugged</em>.</li>
  <li><strong>OnePlus 13 &amp; 12R:</strong> Large circular camera modules shine best in <em>Chalk Lilac Minimal Silicone</em> or <em>Espresso Vegan Leather</em>.</li>
  <li><strong>Google Pixel 9 / 9 Pro:</strong> The visor bar was practically made for retro colourblocking like <em>Disco Lime Bumper Silicone</em>.</li>
  <li><strong>Nothing Phone (2a):</strong> Keep the back design visible with <em>Frost Rim Crystal Clear</em> — zero hiding those iconic LED strips.</li>
  <li><strong>Xiaomi, Realme, Vivo, Oppo &amp; Motorola:</strong> Explore all 40+ supported models in our interactive <a href="/#phone-finder">Phone Finder</a>.</li>
</ul>
<p>Every order above <strong>₹499 ships free across India</strong> with Cash on Delivery available at checkout.</p>`
  },
  {
    title: "Monsoon-Ready Carry: Protecting Your Phone From Splashes, Slips & Bag Scratches",
    slug: "monsoon-ready-phone-case-guide-india",
    excerpt: "Wet hands and slippery glass backs are a risky combo. Simple upgrades that keep your phone safe through rainy commutes.",
    category: "Seasonal",
    tags: "monsoon,grip,rugged,silicone,india",
    cover_image: "/images/blog/blog-monsoon-guide.png",
    swatch_a: "#5B3B7D",
    swatch_b: "#FF6B5E",
    read_time_minutes: 3,
    meta_title: "Monsoon Phone Protection Tips for India | Shravora",
    meta_description: "Keep your smartphone safe from slips and splashes during Indian monsoons with high-grip silicone and rugged Shravora cases.",
    content: `<p>Every July and August, phone repair shops across Mumbai, Pune, Bengaluru, and Delhi see a spike in cracked screens — usually from one wet-hand slip on a tiled platform or auto seat.</p>
<h2>Prioritise Tactile Grip</h2>
<p>Glossy bare glass becomes ice-slippery with a single raindrop. Ribbed rugged edges or wavy silicone bumpers immediately boost hold confidence.</p>
<h2>Raised Bezels Help Protect Screens</h2>
<p>Look for a slightly raised lip around both the display and the camera island so resting your phone flat keeps glass off dusty or rough surfaces.</p>
<h2>Cash on Delivery &amp; Free Shipping</h2>
<p>All Shravora demo orders above ₹499 unlock automatic free shipping at checkout — no promo code hunting required.</p>`
  }
];

async function runSeed() {
  const db = await getDb();
  console.log("Seeding Shravora database at:", db.getDbPath());

  // 1. Seed Moods
  const moodMap = {};
  for (const m of MOODS) {
    const existing = db.get("SELECT id FROM moods WHERE slug = ?", [m.slug]);
    if (existing) {
      moodMap[m.slug] = existing.id;
    } else {
      const r = db.run(
        `INSERT INTO moods (name, slug, tagline, description, bg_color, text_color, accent_color, icon, sort_order)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [m.name, m.slug, m.tagline, m.description, m.bg_color, m.text_color, m.accent_color, m.icon, m.sort_order]
      );
      moodMap[m.slug] = r.lastInsertRowid;
    }
  }

  // 2. Seed Brands & Models
  const brandMap = {};
  const modelMap = {};
  let bOrder = 1;
  for (const entry of BRAND_MODELS) {
    const bSlug = slugify(entry.brand);
    let brandRow = db.get("SELECT id FROM brands WHERE slug = ?", [bSlug]);
    if (!brandRow) {
      const r = db.run("INSERT INTO brands (name, slug, sort_order) VALUES (?, ?, ?)", [entry.brand, bSlug, bOrder]);
      brandRow = { id: r.lastInsertRowid };
    }
    bOrder++;
    brandMap[entry.brand] = brandRow.id;

    for (const mdl of entry.models) {
      const mSlug = slugify(mdl.name);
      let mdlRow = db.get("SELECT id FROM phone_models WHERE brand_id = ? AND slug = ?", [brandRow.id, mSlug]);
      if (!mdlRow) {
        const r = db.run(
          "INSERT INTO phone_models (brand_id, name, slug, release_year, camera_cutout_group) VALUES (?, ?, ?, ?, ?)",
          [brandRow.id, mdl.name, mSlug, mdl.year, mdl.cutout]
        );
        mdlRow = { id: r.lastInsertRowid };
      }
      modelMap[mdl.name] = mdlRow.id;
    }
  }

  // 3. Seed 54 Demo Products
  let insertedProducts = 0;
  for (const p of PRODUCT_SEED) {
    const [
      sku, title, case_type, moodSlug, brandName, modelName, cutout,
      price, compare_at_price, stock, color_name, swatch_a, swatch_b,
      material, finish, protection_level, image_url, hover_image_url, is_bestseller
    ] = p;
    const existing = db.get("SELECT id FROM products WHERE sku = ?", [sku]);
    if (existing) continue;

    const slug = slugify(`${title}-${sku}`);
    const shortDesc = `${finish} ${case_type} cover in ${color_name} — ${protection_level}. Made to fit ${brandName} ${modelName} and available across matching models.`;
    const fullDesc = `Designed in Shravora's signature ${moodSlug.toUpperCase()} mood palette, the ${title} wraps your phone in ${material.toLowerCase()} with a tactile ${finish.toLowerCase()} feel. Engineered with raised camera and screen lips (${protection_level}) so your device stays safe during daily commutes, coffee-table rests, and unexpected slips.\n\nRepresentative studio photo notice: Images showcase the design finish and pattern. Your order is packed with the exact precision camera cutout engineered for the brand and model you choose before adding to cart. This is a demo catalog item for the Shravora store experience.`;
    const rating = 0;
    const reviewCount = 0;

    db.run(
      `INSERT INTO products (
        sku, title, slug, short_description, description, case_type, mood_id, brand_id, model_id,
        compatible_brands, camera_cutout_group, price, compare_at_price, stock, color_name, swatch_a, swatch_b,
        material, finish, protection_level, image_url, hover_image_url, is_bestseller, is_demo, is_representative_image, is_active, rating, review_count
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, 1, ?, ?)`,
      [
        sku, title, slug, shortDesc, fullDesc, case_type,
        moodMap[moodSlug], brandMap[brandName] || null, modelMap[modelName] || null,
        "all", cutout, price, compare_at_price, stock, color_name, swatch_a, swatch_b,
        material, finish, protection_level, image_url, hover_image_url, is_bestseller, rating, reviewCount
      ]
    );
    insertedProducts++;
  }

  // 4. Seed Admin User from Environment Variables
  const adminEmail = (process.env.ADMIN_EMAIL || "admin@gmail.com").trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD || "admin@123";
  const adminName = process.env.ADMIN_NAME || "Shravora Admin";
  const existingAdmin = db.get("SELECT id FROM users WHERE email = ?", [adminEmail]);
  if (!existingAdmin) {
    db.run(
      "INSERT INTO users (name, email, contact, address, password_hash, role) VALUES (?, ?, ?, ?, ?, 'admin')",
      [adminName, adminEmail, "9876543210", "Shravora Studio HQ, Koregaon Park, Pune 411001, Maharashtra", sha1Hash(adminPassword)]
    );
  }

  // 5. Seed Demo Customer Account + 1 Sample Order
  const demoEmail = "priya@example.com";
  let demoUser = db.get("SELECT id FROM users WHERE email = ?", [demoEmail]);
  if (!demoUser) {
    const r = db.run(
      "INSERT INTO users (name, email, contact, address, password_hash, role) VALUES (?, ?, ?, ?, ?, 'customer')",
      ["Priya Kulkarni", demoEmail, "9822112233", "402 Lotus Residency, Bandra West, Mumbai 400050, Maharashtra", sha1Hash("demo1234")]
    );
    demoUser = { id: r.lastInsertRowid };
  }

  const existingOrder = db.get("SELECT id FROM orders WHERE order_number = ?", ["SHV-2026-1001"]);
  if (!existingOrder && demoUser) {
    const sampleProduct = db.get("SELECT * FROM products WHERE sku = ?", ["SHV-MAT-01"]);
    if (sampleProduct) {
      const ord = db.run(
        `INSERT INTO orders (
          order_number, user_id, subtotal, shipping_fee, discount_amount, offer_applied, total_amount,
          payment_method, status, shipping_name, shipping_email, shipping_contact, shipping_address, notes
        ) VALUES (?, ?, ?, ?, 0, ?, ?, 'COD', 'confirmed', ?, ?, ?, ?, ?)`,
        [
          "SHV-2026-1001", demoUser.id, sampleProduct.price, 0, "Free shipping above ₹499",
          sampleProduct.price, "Priya Kulkarni", demoEmail, "9822112233",
          "402 Lotus Residency, Bandra West, Mumbai 400050, Maharashtra", "Demo pre-seeded order (leave at security desk)"
        ]
      );
      db.run(
        `INSERT INTO order_items (
          order_id, product_id, product_title, product_slug, case_type, selected_brand, selected_model,
          image_url, unit_price, quantity, line_total
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`,
        [
          ord.lastInsertRowid, sampleProduct.id, sampleProduct.title, sampleProduct.slug,
          sampleProduct.case_type, "Apple", "iPhone 16 Pro Max", sampleProduct.image_url,
          sampleProduct.price, sampleProduct.price
        ]
      );
    }
  }

  // 6. Seed 6 Blogs
  let insertedBlogs = 0;
  for (let i = 0; i < BLOG_SEED.length; i++) {
    const b = BLOG_SEED[i];
    const existing = db.get("SELECT id FROM blogs WHERE slug = ?", [b.slug]);
    if (existing) continue;
    const daysAgo = (BLOG_SEED.length - i) * 3;
    db.run(
      `INSERT INTO blogs (
        title, slug, excerpt, content, category, tags, cover_image, swatch_a, swatch_b,
        read_time_minutes, meta_title, meta_description, is_published, published_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, datetime('now', ?))`,
      [
        b.title, b.slug, b.excerpt, b.content, b.category, b.tags, b.cover_image,
        b.swatch_a, b.swatch_b, b.read_time_minutes, b.meta_title, b.meta_description, `-${daysAgo} days`
      ]
    );
    insertedBlogs++;
  }

  console.log(`Seed complete! Moods: ${MOODS.length}, Brands: ${BRAND_MODELS.length}, New products: ${insertedProducts}, New blogs: ${insertedBlogs}`);
  return true;
}

if (require.main === module) {
  runSeed()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error("Seed error:", err);
      process.exit(1);
    });
}

module.exports = { runSeed };
