function requireAuth(req, res, next) {
  if (!req.session || !req.session.user) {
    req.session.returnTo = req.originalUrl;
    req.session.flash = { type: "info", message: "Please log in to continue." };
    const wantsJson = req.headers.accept && req.headers.accept.includes("application/json");
    if (wantsJson) return res.status(401).json({ error: "Authentication required", redirect: "/login" });
    return res.redirect("/login");
  }
  next();
}

function requireAdmin(req, res, next) {
  if (!req.session || !req.session.user) {
    req.session.returnTo = req.originalUrl;
    req.session.flash = { type: "info", message: "Please sign in with your admin account." };
    return res.redirect("/login");
  }
  if (req.session.user.role !== "admin") {
    return res.status(403).render("error", {
      statusCode: 403,
      title: "Admin Access Required",
      message: "You don't have permission to view this page.",
      seo: { title: "403 Forbidden | Shravora", description: "Admin access required.", keywords: "shravora" }
    });
  }
  next();
}

module.exports = { requireAuth, requireAdmin };
