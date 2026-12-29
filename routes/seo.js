const express = require("express");
const { getDb } = require("../db/database");
const { CASE_TYPES, safeJsonLd, sanitizeText } = require("../utils/helpers");

const router = express.Router();

// Blogs index
router.get("/blogs", async (req, res) => {
  const db = await getDb();
  const blogs = db.all("SELECT * FROM blogs WHERE is_published = 1 ORDER BY published_at DESC");
  res.render("blogs/index", {
    blogs,
    seo: {
      title: "Journal & Style Guides | Shravora Blog",
      description: "Tips on phone case moods, materials, camera cutout accuracy, cleaning routines, and the best covers for India's top phones.",
      keywords: "shravora blog, phone case guide india, clear case cleaning tips, rugged vs silicone",
      canonical: `${res.locals.siteUrl}/blogs`
    }
  });
});

// Single blog post
router.get("/blogs/:slug", async (req, res) => {
  const db = await getDb();
  const slug = sanitizeText(req.params.slug, 150);
  const blog = db.get("SELECT * FROM blogs WHERE slug = ? AND is_published = 1", [slug]);
  if (!blog) {
    return res.status(404).render("error", {
      statusCode: 404,
      title: "Article Not Found",
      message: "We couldn't find that blog post.",
      seo: { title: "404 Not Found | Shravora", description: "Article not found.", keywords: "shravora blog" }
    });
  }

  const otherBlogs = db.all("SELECT * FROM blogs WHERE is_published = 1 AND id != ? ORDER BY published_at DESC LIMIT 3", [blog.id]);
  const featuredProducts = db.all(
    `SELECT p.*, m.name AS mood_name, m.slug AS mood_slug, m.bg_color AS mood_bg, m.text_color AS mood_text
     FROM products p JOIN moods m ON m.id = p.mood_id
     WHERE p.is_active = 1 AND p.is_bestseller = 1 LIMIT 4`
  );

  const articleLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    "headline": blog.title,
    "description": blog.excerpt,
    "author": { "@type": "Organization", "name": blog.author },
    "publisher": {
      "@type": "Organization",
      "name": "Shravora",
      "logo": { "@type": "ImageObject", "url": `${res.locals.siteUrl}/images/shravora-logo.svg` }
    },
    "datePublished": blog.published_at,
    "mainEntityOfPage": `${res.locals.siteUrl}/blogs/${blog.slug}`
  };

  res.render("blogs/show", {
    blog,
    otherBlogs,
    featuredProducts,
    seo: {
      title: blog.meta_title || `${blog.title} | Shravora`,
      description: blog.meta_description || blog.excerpt,
      keywords: blog.tags,
      canonical: `${res.locals.siteUrl}/blogs/${blog.slug}`,
      ogType: "article",
      jsonLd: safeJsonLd(articleLd)
    }
  });
});

// Legal pages
const LEGAL_PAGES = [
  { route: "/terms", view: "legal/terms", title: "Terms & Conditions | Shravora", desc: "Terms of use, demo catalog notice, COD orders, cancellation, and shipping terms for Shravora India." },
  { route: "/privacy", view: "legal/privacy", title: "Privacy Policy | Shravora", desc: "How Shravora collects, stores, and protects customer information." },
  { route: "/cookies", view: "legal/cookies", title: "Cookie Policy | Shravora", desc: "Understand essential session cookies, CSRF security tokens, and consent preferences at Shravora." },
  { route: "/gdpr", view: "legal/gdpr", title: "GDPR & Data Rights | Shravora", desc: "Learn how to access, rectify, export, or erase your personal data held by Shravora." }
];

LEGAL_PAGES.forEach((p) => {
  router.get(p.route, (_req, res) => {
    res.render(p.view, {
      seo: {
        title: p.title,
        description: p.desc,
        keywords: "shravora legal, privacy, terms, cookies, gdpr",
        canonical: `${res.locals.siteUrl}${p.route}`
      }
    });
  });
});

// robots.txt
router.get("/robots.txt", (_req, res) => {
  const siteUrl = (process.env.SITE_URL || "http://localhost:3000").replace(/\/+$/, "");
  res.type("text/plain").send(
`User-agent: *
Allow: /
Disallow: /admin
Disallow: /cart
Disallow: /checkout
Disallow: /account
Disallow: /wishlist
Disallow: /order-success

Sitemap: ${siteUrl}/sitemap.xml
`
  );
});

// Dynamic sitemap.xml
router.get("/sitemap.xml", async (_req, res) => {
  const db = await getDb();
  const siteUrl = (process.env.SITE_URL || "http://localhost:3000").replace(/\/+$/, "");
  const products = db.all("SELECT slug, updated_at FROM products WHERE is_active = 1");
  const blogs = db.all("SELECT slug, published_at FROM blogs WHERE is_published = 1");
  const moods = db.all("SELECT slug FROM moods ORDER BY sort_order ASC");

  const urls = [
    { loc: `${siteUrl}/`, prio: "1.0", freq: "daily" },
    { loc: `${siteUrl}/shop`, prio: "0.9", freq: "daily" },
    { loc: `${siteUrl}/blogs`, prio: "0.8", freq: "weekly" },
    { loc: `${siteUrl}/terms`, prio: "0.3", freq: "yearly" },
    { loc: `${siteUrl}/privacy`, prio: "0.3", freq: "yearly" },
    { loc: `${siteUrl}/cookies`, prio: "0.3", freq: "yearly" },
    { loc: `${siteUrl}/gdpr`, prio: "0.3", freq: "yearly" }
  ];

  moods.forEach((m) => urls.push({ loc: `${siteUrl}/shop?mood=${encodeURIComponent(m.slug)}`, prio: "0.8", freq: "weekly" }));
  CASE_TYPES.forEach((t) => urls.push({ loc: `${siteUrl}/shop?type=${encodeURIComponent(t.slug)}`, prio: "0.8", freq: "weekly" }));
  products.forEach((p) => urls.push({ loc: `${siteUrl}/product/${encodeURIComponent(p.slug)}`, prio: "0.7", freq: "weekly" }));
  blogs.forEach((b) => urls.push({ loc: `${siteUrl}/blogs/${encodeURIComponent(b.slug)}`, prio: "0.7", freq: "monthly" }));

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${u.loc}</loc><changefreq>${u.freq}</changefreq><priority>${u.prio}</priority></url>`).join("\n")}
</urlset>`;

  res.type("application/xml").send(xml);
});

module.exports = router;
