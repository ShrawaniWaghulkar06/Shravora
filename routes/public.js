const express = require("express");
const { getDb } = require("../db/database");
const {
  CASE_TYPES,
  CUTOUT_GROUPS,
  toSafeInt,
  sanitizeText,
  safeJsonLd,
  formatINR
} = require("../utils/helpers");

const router = express.Router();

// Health check for Render
router.get("/health", (req, res) => {
  res.json({ status: "ok", brand: "Shravora", time: new Date().toISOString() });
});

// JSON API for cascading Phone Finder & Shop model dropdown
router.get("/api/models", async (req, res) => {
  const db = await getDb();
  const brandSlug = sanitizeText(req.query.brand || "", 80);
  const brandId = toSafeInt(req.query.brand_id, 0, 0, 10000);

  let models = [];
  if (brandId > 0) {
    models = db.all(
      `SELECT m.id, m.name, m.slug, m.release_year, m.camera_cutout_group, b.name AS brand_name, b.slug AS brand_slug
       FROM phone_models m JOIN brands b ON b.id = m.brand_id
       WHERE m.brand_id = ? AND m.is_active = 1
       ORDER BY m.release_year DESC, m.name ASC`,
      [brandId]
    );
  } else if (brandSlug) {
    models = db.all(
      `SELECT m.id, m.name, m.slug, m.release_year, m.camera_cutout_group, b.name AS brand_name, b.slug AS brand_slug
       FROM phone_models m JOIN brands b ON b.id = m.brand_id
       WHERE b.slug = ? AND m.is_active = 1
       ORDER BY m.release_year DESC, m.name ASC`,
      [brandSlug]
    );
  } else {
    models = db.all(
      `SELECT m.id, m.name, m.slug, m.release_year, m.camera_cutout_group, b.name AS brand_name, b.slug AS brand_slug
       FROM phone_models m JOIN brands b ON b.id = m.brand_id
       WHERE m.is_active = 1
       ORDER BY b.sort_order ASC, m.release_year DESC, m.name ASC`
    );
  }
  res.json({ models });
});

// Cookie consent endpoint (Accept / Reject)
router.post("/consent", (req, res) => {
  const choice = req.body.choice === "accepted" ? "accepted" : "rejected";
  res.cookie("shravora_cookie_consent", choice, {
    maxAge: 1000 * 60 * 60 * 24 * 180,
    httpOnly: false,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production"
  });
  const wantsJson = req.headers.accept && req.headers.accept.includes("application/json");
  if (wantsJson) return res.json({ ok: true, choice });
  const back = req.get("Referer") || "/";
  res.redirect(back.startsWith("/") || back.startsWith(res.locals.siteUrl) ? back : "/");
});

// Home page
router.get("/", async (req, res) => {
  const db = await getDb();
  const moods = db.all("SELECT * FROM moods ORDER BY sort_order ASC, name ASC");
  const brands = db.all("SELECT * FROM brands ORDER BY sort_order ASC, name ASC");
  const allModels = db.all(
    `SELECT m.*, b.slug AS brand_slug, b.name AS brand_name
     FROM phone_models m JOIN brands b ON b.id = m.brand_id
     WHERE m.is_active = 1 ORDER BY m.release_year DESC, m.name ASC`
  );
  const bestSellers = db.all(
    `SELECT p.*, m.name AS mood_name, m.slug AS mood_slug, m.bg_color AS mood_bg, m.text_color AS mood_text,
            b.name AS brand_name, pm.name AS model_name
     FROM products p
     JOIN moods m ON m.id = p.mood_id
     LEFT JOIN brands b ON b.id = p.brand_id
     LEFT JOIN phone_models pm ON pm.id = p.model_id
     WHERE p.is_active = 1 AND p.is_bestseller = 1
     ORDER BY p.is_bestseller DESC, p.id ASC
     LIMIT 8`
  );
  const blogs = db.all(
    "SELECT * FROM blogs WHERE is_published = 1 ORDER BY published_at DESC LIMIT 3"
  );

  // Category counts
  const countRows = db.all(
    "SELECT case_type, COUNT(*) AS cnt FROM products WHERE is_active = 1 GROUP BY case_type"
  );
  const typeCounts = {};
  countRows.forEach((r) => { typeCounts[r.case_type] = Number(r.cnt); });

  const moodCountsRows = db.all(
    "SELECT mood_id, COUNT(*) AS cnt FROM products WHERE is_active = 1 GROUP BY mood_id"
  );
  const moodCounts = {};
  moodCountsRows.forEach((r) => { moodCounts[r.mood_id] = Number(r.cnt); });

  // Wishlist ids for logged-in user
  const wishlistIds = new Set();
  if (req.session.user) {
    db.all("SELECT product_id FROM wishlist WHERE user_id = ?", [req.session.user.id])
      .forEach((w) => wishlistIds.add(w.product_id));
  }

  const orgSchema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "name": "Shravora",
        "url": res.locals.siteUrl,
        "logo": `${res.locals.siteUrl}/images/shravora-logo.svg`,
        "description": "Vibrant, mood-first designer phone cases in India with precision camera cutouts for Apple, Samsung, OnePlus, Xiaomi, Realme, Vivo, Oppo, Motorola, Google Pixel, and Nothing."
      },
      {
        "@type": "WebSite",
        "name": "Shravora",
        "url": res.locals.siteUrl,
        "potentialAction": {
          "@type": "SearchAction",
          "target": `${res.locals.siteUrl}/shop?q={search_term_string}`,
          "query-input": "required name=search_term_string"
        }
      }
    ]
  };

  res.render("home", {
    moods,
    moodCounts,
    brands,
    allModels,
    caseTypes: CASE_TYPES,
    typeCounts,
    bestSellers,
    blogs,
    wishlistIds,
    heroImage: "/images/hero-cases.png",
    seo: {
      title: "Shravora — Dress Your Phone | Mood-First Phone Cases in India",
      description: "Shop vibrant silicone, clear, matte, leather-look, wallet, and rugged phone cases by mood — Calm, Bold, Cute, Minimal, or Retro. Free shipping above ₹499 across India.",
      keywords: "shravora, phone cases india, mobile cover, iphone 16 case, samsung s25 ultra cover, oneplus 13 case, mood phone cases, silicone cover, rugged case",
      canonical: `${res.locals.siteUrl}/`,
      jsonLd: safeJsonLd(orgSchema)
    }
  });
});

// Shop catalog with search + full filters + sort
router.get("/shop", async (req, res) => {
  const db = await getDb();
  const q = sanitizeText(req.query.q || "", 120);
  const brandSlug = sanitizeText(req.query.brand || "", 60);
  const modelSlug = sanitizeText(req.query.model || "", 80);
  const caseType = sanitizeText(req.query.type || "", 40);
  const moodSlug = sanitizeText(req.query.mood || "", 40);
  const minPrice = req.query.minPrice ? toSafeInt(req.query.minPrice, 0, 0, 10000) : "";
  const maxPrice = req.query.maxPrice ? toSafeInt(req.query.maxPrice, 5000, 0, 10000) : "";
  const sort = sanitizeText(req.query.sort || "featured", 30);

  const where = ["p.is_active = 1"];
  const params = [];

  if (q) {
    where.push(`(p.title LIKE ? OR p.short_description LIKE ? OR p.color_name LIKE ? OR p.case_type LIKE ? OR m.name LIKE ? OR COALESCE(b.name,'') LIKE ? OR COALESCE(pm.name,'') LIKE ?)`);
    const like = `%${q}%`;
    params.push(like, like, like, like, like, like, like);
  }

  let selectedBrand = null;
  if (brandSlug) {
    selectedBrand = db.get("SELECT * FROM brands WHERE slug = ?", [brandSlug]);
    if (selectedBrand) {
      // Products matching this brand directly OR universal designs with compatible_brands = 'all'
      where.push("(p.brand_id = ? OR p.compatible_brands = 'all')");
      params.push(selectedBrand.id);
    }
  }

  let selectedModel = null;
  if (modelSlug) {
    selectedModel = db.get(
      `SELECT pm.*, b.name AS brand_name, b.slug AS brand_slug
       FROM phone_models pm JOIN brands b ON b.id = pm.brand_id
       WHERE pm.slug = ?`,
      [modelSlug]
    );
    if (selectedModel && !selectedBrand) {
      selectedBrand = { id: selectedModel.brand_id, name: selectedModel.brand_name, slug: selectedModel.brand_slug };
    }
  }

  const validTypes = CASE_TYPES.map((t) => t.slug);
  if (caseType && validTypes.includes(caseType)) {
    where.push("p.case_type = ?");
    params.push(caseType);
  }

  if (moodSlug) {
    where.push("m.slug = ?");
    params.push(moodSlug);
  }

  if (minPrice !== "" && minPrice >= 0) {
    where.push("p.price >= ?");
    params.push(minPrice);
  }

  if (maxPrice !== "" && maxPrice > 0) {
    where.push("p.price <= ?");
    params.push(maxPrice);
  }

  let orderBy = "p.is_bestseller DESC, p.id DESC";
  if (sort === "price_asc") orderBy = "p.price ASC";
  else if (sort === "price_desc") orderBy = "p.price DESC";
  else if (sort === "newest") orderBy = "p.created_at DESC, p.id DESC";
  else if (sort === "bestsellers") orderBy = "p.is_bestseller DESC, p.id ASC";

  // When a brand is selected, put exact-cutout / featured-brand products first
  const brandBoost = selectedBrand ? `CASE WHEN p.brand_id = ${Number(selectedBrand.id)} THEN 0 ELSE 1 END, ` : "";
  const modelBoost = selectedModel ? `CASE WHEN p.camera_cutout_group = ? THEN 0 ELSE 1 END, ` : "";
  const fullParams = selectedModel ? [...params, selectedModel.camera_cutout_group] : params;

  const products = db.all(
    `SELECT p.*, m.name AS mood_name, m.slug AS mood_slug, m.bg_color AS mood_bg, m.text_color AS mood_text,
            b.name AS brand_name, b.slug AS brand_slug, pm.name AS model_name, pm.slug AS model_slug
     FROM products p
     JOIN moods m ON m.id = p.mood_id
     LEFT JOIN brands b ON b.id = p.brand_id
     LEFT JOIN phone_models pm ON pm.id = p.model_id
     WHERE ${where.join(" AND ")}
     ORDER BY ${brandBoost}${modelBoost}${orderBy}`,
    fullParams
  );

  const moods = db.all("SELECT * FROM moods ORDER BY sort_order ASC");
  const brands = db.all("SELECT * FROM brands ORDER BY sort_order ASC");
  const models = selectedBrand
    ? db.all("SELECT * FROM phone_models WHERE brand_id = ? AND is_active = 1 ORDER BY release_year DESC, name ASC", [selectedBrand.id])
    : db.all(
        `SELECT pm.*, b.slug AS brand_slug, b.name AS brand_name
         FROM phone_models pm JOIN brands b ON b.id = pm.brand_id
         WHERE pm.is_active = 1 ORDER BY b.sort_order ASC, pm.release_year DESC`
      );

  const wishlistIds = new Set();
  if (req.session.user) {
    db.all("SELECT product_id FROM wishlist WHERE user_id = ?", [req.session.user.id])
      .forEach((w) => wishlistIds.add(w.product_id));
  }

  const activeTitleParts = [];
  if (moodSlug) activeTitleParts.push(`${moodSlug.charAt(0).toUpperCase() + moodSlug.slice(1)} Mood`);
  if (caseType) activeTitleParts.push(`${caseType.replace("-", " ")} Cases`);
  if (selectedModel) activeTitleParts.push(`for ${selectedModel.name}`);
  else if (selectedBrand) activeTitleParts.push(`for ${selectedBrand.name}`);
  if (q) activeTitleParts.push(`"${q}"`);
  const dynamicTitle = activeTitleParts.length
    ? `${activeTitleParts.join(" · ")} | Shop Shravora`
    : "Shop All Phone Cases | Shravora India";

  const breadcrumbLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "itemListElement": [
      { "@type": "ListItem", "position": 1, "name": "Home", "item": `${res.locals.siteUrl}/` },
      { "@type": "ListItem", "position": 2, "name": "Shop", "item": `${res.locals.siteUrl}/shop` }
    ]
  };

  res.render("shop", {
    products,
    moods,
    brands,
    models,
    caseTypes: CASE_TYPES,
    cutoutGroups: CUTOUT_GROUPS,
    wishlistIds,
    selectedBrand,
    selectedModel,
    filters: { q, brand: brandSlug, model: modelSlug, type: caseType, mood: moodSlug, minPrice, maxPrice, sort },
    seo: {
      title: dynamicTitle,
      description: `Browse ${products.length} demo Shravora phone cases across silicone, clear, matte, leather-look, wallet & rugged styles. Filter by brand, model, mood, and price.`,
      keywords: "buy phone cases online india, mood phone covers, silicone case, matte case, wallet cover, rugged case, shravora shop",
      canonical: `${res.locals.siteUrl}/shop`,
      jsonLd: safeJsonLd(breadcrumbLd)
    }
  });
});

// Product detail page
router.get("/product/:slug", async (req, res) => {
  const db = await getDb();
  const slug = sanitizeText(req.params.slug, 140);
  const product = db.get(
    `SELECT p.*, m.name AS mood_name, m.slug AS mood_slug, m.bg_color AS mood_bg, m.text_color AS mood_text, m.tagline AS mood_tagline,
            b.name AS brand_name, b.slug AS brand_slug, pm.name AS model_name, pm.slug AS model_slug
     FROM products p
     JOIN moods m ON m.id = p.mood_id
     LEFT JOIN brands b ON b.id = p.brand_id
     LEFT JOIN phone_models pm ON pm.id = p.model_id
     WHERE p.slug = ? AND p.is_active = 1`,
    [slug]
  );

  if (!product) {
    return res.status(404).render("error", {
      statusCode: 404,
      title: "Case Not Found",
      message: "That phone case doesn't seem to be on our shelf right now.",
      seo: { title: "404 Not Found | Shravora", description: "Product not found.", keywords: "shravora" }
    });
  }

  const brands = db.all("SELECT * FROM brands ORDER BY sort_order ASC");
  const allModels = db.all(
    `SELECT pm.*, b.name AS brand_name, b.slug AS brand_slug
     FROM phone_models pm JOIN brands b ON b.id = pm.brand_id
     WHERE pm.is_active = 1 ORDER BY b.sort_order ASC, pm.release_year DESC, pm.name ASC`
  );

  // Pre-selected brand/model from query params (e.g. from Phone Finder!)
  const preModelSlug = sanitizeText(req.query.model || "", 80);
  const preModel = preModelSlug
    ? allModels.find((m) => m.slug === preModelSlug)
    : allModels.find((m) => m.id === product.model_id) || allModels[0];

  const related = db.all(
    `SELECT p.*, m.name AS mood_name, m.slug AS mood_slug, m.bg_color AS mood_bg, m.text_color AS mood_text
     FROM products p JOIN moods m ON m.id = p.mood_id
     WHERE p.is_active = 1 AND p.id != ? AND (p.mood_id = ? OR p.case_type = ?)
     ORDER BY (p.mood_id = ?) DESC, p.is_bestseller DESC, p.id ASC
     LIMIT 4`,
    [product.id, product.mood_id, product.case_type, product.mood_id]
  );

  const inWishlist = req.session.user
    ? Boolean(db.get("SELECT id FROM wishlist WHERE user_id = ? AND product_id = ?", [req.session.user.id, product.id]))
    : false;

  const cutoutLabel = (CUTOUT_GROUPS.find((c) => c.code === product.camera_cutout_group) || {}).label || product.camera_cutout_group;

  const productSchema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Product",
        "name": product.title,
        "sku": product.sku,
        "description": product.short_description,
        "image": `${res.locals.siteUrl}${product.image_url}`,
        "brand": { "@type": "Brand", "name": "Shravora" },
        "category": `Phone Case > ${product.case_type}`,
        "offers": {
          "@type": "Offer",
          "url": `${res.locals.siteUrl}/product/${product.slug}`,
          "priceCurrency": "INR",
          "price": String(product.price),
          "availability": product.stock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock"
        }
      },
      {
        "@type": "BreadcrumbList",
        "itemListElement": [
          { "@type": "ListItem", "position": 1, "name": "Home", "item": `${res.locals.siteUrl}/` },
          { "@type": "ListItem", "position": 2, "name": "Shop", "item": `${res.locals.siteUrl}/shop` },
          { "@type": "ListItem", "position": 3, "name": product.title, "item": `${res.locals.siteUrl}/product/${product.slug}` }
        ]
      }
    ]
  };

  res.render("product", {
    product,
    brands,
    allModels,
    preModel,
    cutoutLabel,
    cutoutGroups: CUTOUT_GROUPS,
    related,
    inWishlist,
    formatINR,
    seo: {
      title: `${product.title} (${formatINR(product.price)}) | Shravora`,
      description: product.short_description,
      keywords: `${product.title}, ${product.case_type} phone case, ${product.mood_name} phone cover, shravora india`,
      canonical: `${res.locals.siteUrl}/product/${product.slug}`,
      ogType: "product",
      jsonLd: safeJsonLd(productSchema)
    }
  });
});

module.exports = router;
