const crypto = require("crypto");

/**
 * Synchronizer-token CSRF middleware backed by express-session.
 * Accepts token from req.body._csrf, x-csrf-token header, or csrf-token header.
 * Note: For multipart/form-data routes (like admin photo upload), verify AFTER multer runs
 * by passing verifyCsrf explicitly on those routes as well.
 */
function ensureCsrfToken(req, res, next) {
  if (!req.session) return next();
  if (!req.session.csrfToken) {
    req.session.csrfToken = crypto.randomBytes(32).toString("hex");
  }
  res.locals.csrfToken = req.session.csrfToken;
  next();
}

function tokensMatch(a, b) {
  if (!a || !b || typeof a !== "string" || typeof b !== "string") return false;
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function verifyCsrf(req, res, next) {
  const safeMethods = ["GET", "HEAD", "OPTIONS"];
  if (safeMethods.includes(req.method)) return next();

  // Multipart forms are validated right after multer parses req.body
  const contentType = req.headers["content-type"] || "";
  if (contentType.startsWith("multipart/form-data") && !req.body?._csrf && !req.headers["x-csrf-token"]) {
    // Allow route-level verifyCsrf after multer runs
    if (req.path.startsWith("/admin/products")) return next();
  }

  const submitted =
    (req.body && req.body._csrf) ||
    req.headers["x-csrf-token"] ||
    req.headers["csrf-token"] ||
    (req.query && req.query._csrf);

  if (!req.session || !tokensMatch(submitted, req.session.csrfToken)) {
    const wantsJson = req.headers.accept && req.headers.accept.includes("application/json");
    if (wantsJson) {
      return res.status(403).json({ error: "Invalid or missing CSRF token. Please refresh the page." });
    }
    if (req.session) {
      req.session.flash = { type: "error", message: "Your session token expired. Please try submitting again." };
    }
    return res.status(403).render("error", {
      statusCode: 403,
      title: "Security Check Failed",
      message: "Invalid or missing CSRF token. Please go back, refresh the page, and try again.",
      seo: { title: "403 Forbidden | Shravora", description: "Security verification failed.", keywords: "shravora" }
    });
  }
  next();
}

function verifyCsrfStrict(req, res, next) {
  const submitted =
    (req.body && req.body._csrf) ||
    req.headers["x-csrf-token"] ||
    req.headers["csrf-token"];
  if (!req.session || !tokensMatch(submitted, req.session.csrfToken)) {
    return res.status(403).render("error", {
      statusCode: 403,
      title: "Security Check Failed",
      message: "Invalid or missing CSRF token on upload form. Please refresh and retry.",
      seo: { title: "403 Forbidden | Shravora", description: "Security verification failed.", keywords: "shravora" }
    });
  }
  next();
}

module.exports = { ensureCsrfToken, verifyCsrf, verifyCsrfStrict };
