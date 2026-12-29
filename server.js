require("dotenv").config();
const path = require("path");
const express = require("express");
const session = require("express-session");
const cookieParser = require("cookie-parser");
const helmet = require("helmet");

const { getDb } = require("./db/database");
const { runSeed } = require("./db/seed");
const { ensureCsrfToken, verifyCsrf } = require("./middleware/csrf");
const { imageExists, formatINR, getShippingSummary, CASE_TYPES } = require("./utils/helpers");

const publicRoutes = require("./routes/public");
const authRoutes = require("./routes/auth");
const cartRoutes = require("./routes/cart");
const adminRoutes = require("./routes/admin");
const seoRoutes = require("./routes/seo");

const app = express();
const PORT = Number(process.env.PORT || 3000);
const isProd = process.env.NODE_ENV === "production";

if (isProd) {
  app.set("trust proxy", 1);
}

app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

// Security headers (allow Google Fonts + JSON-LD inline script blocks safely)
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'"],
        styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
        fontSrc: ["'self'", "https://fonts.gstatic.com", "data:"],
        imgSrc: ["'self'", "data:", "blob:"],
        connectSrc: ["'self'"],
        objectSrc: ["'none'"],
        frameAncestors: ["'self'"]
      }
    },
    crossOriginEmbedderPolicy: false
  })
);

app.use(express.static(path.join(__dirname, "public"), { maxAge: isProd ? "7d" : 0 }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));
app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());

app.use(
  session({
    name: "shravora.sid",
    secret: process.env.SESSION_SECRET || "shravora-dev-secret-change-me",
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: "lax",
      secure: isProd,
      maxAge: 1000 * 60 * 60 * 24 * 7
    }
  })
);

app.use(ensureCsrfToken);

// Global template helpers & session state
app.use(async (req, res, next) => {
  const siteUrl = (process.env.SITE_URL || `http://localhost:${PORT}`).replace(/\/+$/, "");
  res.locals.siteUrl = siteUrl;
  res.locals.googleSiteVerification = process.env.GOOGLE_SITE_VERIFICATION || "";
  res.locals.currentUser = req.session.user || null;
  res.locals.currentPath = req.path;
  res.locals.imageExists = imageExists;
  res.locals.formatINR = formatINR;
  res.locals.getShippingSummary = getShippingSummary;
  res.locals.globalCaseTypes = CASE_TYPES;
  res.locals.freeShippingThreshold = Number(process.env.FREE_SHIPPING_THRESHOLD || 499);
  res.locals.cookieConsent = req.cookies.shravora_cookie_consent || "";
  res.locals.flash = req.session.flash || null;
  delete req.session.flash;

  res.locals.cartCount = 0;
  res.locals.wishlistCount = 0;
  res.locals.navMoods = [];
  try {
    const db = await getDb();
    res.locals.navMoods = db.all("SELECT name, slug, bg_color, accent_color FROM moods ORDER BY sort_order ASC");
    if (req.session.user) {
      const c = db.get("SELECT COALESCE(SUM(quantity), 0) AS cnt FROM cart_items WHERE user_id = ?", [req.session.user.id]);
      const w = db.get("SELECT COUNT(*) AS cnt FROM wishlist WHERE user_id = ?", [req.session.user.id]);
      res.locals.cartCount = Number(c ? c.cnt : 0);
      res.locals.wishlistCount = Number(w ? w.cnt : 0);
    }
  } catch (_) {}

  next();
});

// CSRF protection on all state-changing requests
app.use(verifyCsrf);

// Mount routes
app.use("/", publicRoutes);
app.use("/", authRoutes);
app.use("/", cartRoutes);
app.use("/admin", adminRoutes);
app.use("/", seoRoutes);

// 404 handler
app.use((req, res) => {
  res.status(404).render("error", {
    statusCode: 404,
    title: "Page Not Found",
    message: `We couldn't find "${req.path}". Let's get you back to dressing your phone.`,
    seo: { title: "404 Not Found | Shravora", description: "Page not found.", keywords: "shravora" }
  });
});

// Error handler
app.use((err, _req, res, _next) => {
  console.error("Server error:", err);
  res.status(err.status || 500).render("error", {
    statusCode: err.status || 500,
    title: "Something Went Wrong",
    message: isProd ? "An unexpected error occurred. Please try again in a moment." : err.message,
    seo: { title: "Error | Shravora", description: "Unexpected server error.", keywords: "shravora" }
  });
});

async function start() {
  await getDb();
  // Auto-seed once on fresh database so Render deploys work seamlessly with zero manual step
  const db = await getDb();
  const productCount = db.get("SELECT COUNT(*) AS cnt FROM products").cnt;
  const adminCount = db.get("SELECT COUNT(*) AS cnt FROM users WHERE role = 'admin'").cnt;
  if (productCount === 0 || adminCount === 0) {
    await runSeed();
  }
  app.listen(PORT, () => {
    console.log(`Shravora server running at http://localhost:${PORT} (env: ${process.env.NODE_ENV || "development"})`);
  });
}

if (require.main === module) {
  start().catch((err) => {
    console.error("Failed to start Shravora:", err);
    process.exit(1);
  });
}

module.exports = app;
