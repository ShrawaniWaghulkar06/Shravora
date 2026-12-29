const express = require("express");
const path = require("path");
const fs = require("fs");
const multer = require("multer");
const { getDb } = require("../db/database");
const { requireAdmin } = require("../middleware/auth");
const { verifyCsrfStrict } = require("../middleware/csrf");
const {
  CASE_TYPES,
  CUTOUT_GROUPS,
  ORDER_STATUSES,
  slugify,
  sanitizeText,
  toSafeInt,
  clearImageCache
} = require("../utils/helpers");

const router = express.Router();

// Multer setup for optional admin studio product image uploads
const uploadDir = path.join(__dirname, "..", "public", "images", "products");
fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || ".png").toLowerCase();
    const safeExt = [".png", ".jpg", ".jpeg", ".webp"].includes(ext) ? ext : ".png";
    const base = slugify(path.basename(file.originalname || "case", ext)) || "case";
    cb(null, `${base}-${Date.now()}${safeExt}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 4 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = ["image/png", "image/jpeg", "image/webp"];
    if (allowed.includes(file.mimetype)) return cb(null, true);
    cb(new Error("Only PNG, JPEG, or WebP studio images are allowed."));
  }
});

router.use(requireAdmin);

// Dashboard overview
router.get("/", async (req, res) => {
  const db = await getDb();
  const stats = {
    products: db.get("SELECT COUNT(*) AS cnt FROM products").cnt,
    activeProducts: db.get("SELECT COUNT(*) AS cnt FROM products WHERE is_active = 1").cnt,
    lowStock: db.get("SELECT COUNT(*) AS cnt FROM products WHERE stock <= 15 AND is_active = 1").cnt,
    orders: db.get("SELECT COUNT(*) AS cnt FROM orders").cnt,
    pendingOrders: db.get("SELECT COUNT(*) AS cnt FROM orders WHERE status IN ('placed','confirmed','packed')").cnt,
    revenue: db.get("SELECT COALESCE(SUM(total_amount),0) AS total FROM orders WHERE status != 'cancelled'").total,
    users: db.get("SELECT COUNT(*) AS cnt FROM users WHERE role = 'customer'").cnt,
    models: db.get("SELECT COUNT(*) AS cnt FROM phone_models").cnt,
    moods: db.get("SELECT COUNT(*) AS cnt FROM moods").cnt
  };

  const recentOrders = db.all("SELECT * FROM orders ORDER BY created_at DESC, id DESC LIMIT 6");
  const lowStockProducts = db.all(
    `SELECT p.*, m.name AS mood_name FROM products p JOIN moods m ON m.id = p.mood_id
     WHERE p.stock <= 20 ORDER BY p.stock ASC LIMIT 8`
  );
  const moodStats = db.all(
    `SELECT m.name, m.bg_color, m.text_color, COUNT(p.id) AS cnt
     FROM moods m LEFT JOIN products p ON p.mood_id = m.id
     GROUP BY m.id ORDER BY m.sort_order ASC`
  );

  res.render("admin/dashboard", {
    stats,
    recentOrders,
    lowStockProducts,
    moodStats,
    activeTab: "dashboard",
    seo: { title: "Admin Dashboard | Shravora", description: "Shravora store management dashboard.", keywords: "shravora admin" }
  });
});

// === PRODUCTS ===
router.get("/products", async (req, res) => {
  const db = await getDb();
  const q = sanitizeText(req.query.q || "", 80);
  let sql = `
    SELECT p.*, m.name AS mood_name, b.name AS brand_name, pm.name AS model_name
    FROM products p
    JOIN moods m ON m.id = p.mood_id
    LEFT JOIN brands b ON b.id = p.brand_id
    LEFT JOIN phone_models pm ON pm.id = p.model_id
  `;
  const params = [];
  if (q) {
    sql += " WHERE p.title LIKE ? OR p.sku LIKE ? OR p.case_type LIKE ?";
    const like = `%${q}%`;
    params.push(like, like, like);
  }
  sql += " ORDER BY p.id DESC";
  const products = db.all(sql, params);
  const moods = db.all("SELECT * FROM moods ORDER BY sort_order ASC");
  const brands = db.all("SELECT * FROM brands ORDER BY sort_order ASC");
  const models = db.all("SELECT * FROM phone_models ORDER BY brand_id ASC, name ASC");

  res.render("admin/products", {
    products,
    moods,
    brands,
    models,
    caseTypes: CASE_TYPES,
    cutoutGroups: CUTOUT_GROUPS,
    q,
    editing: null,
    activeTab: "products",
    seo: { title: "Manage Products | Shravora Admin", description: "Add, edit, or delete products.", keywords: "admin products" }
  });
});

router.get("/products/:id/edit", async (req, res) => {
  const db = await getDb();
  const id = toSafeInt(req.params.id, 0, 1, 100000);
  const editing = db.get("SELECT * FROM products WHERE id = ?", [id]);
  if (!editing) return res.redirect("/admin/products");

  const products = db.all(
    `SELECT p.*, m.name AS mood_name, b.name AS brand_name, pm.name AS model_name
     FROM products p JOIN moods m ON m.id = p.mood_id
     LEFT JOIN brands b ON b.id = p.brand_id
     LEFT JOIN phone_models pm ON pm.id = p.model_id
     ORDER BY p.id DESC`
  );
  const moods = db.all("SELECT * FROM moods ORDER BY sort_order ASC");
  const brands = db.all("SELECT * FROM brands ORDER BY sort_order ASC");
  const models = db.all("SELECT * FROM phone_models ORDER BY brand_id ASC, name ASC");

  res.render("admin/products", {
    products,
    moods,
    brands,
    models,
    caseTypes: CASE_TYPES,
    cutoutGroups: CUTOUT_GROUPS,
    q: "",
    editing,
    activeTab: "products",
    seo: { title: `Edit ${editing.title} | Shravora Admin`, description: "Edit product.", keywords: "admin edit product" }
  });
});

router.post(
  "/products/save",
  upload.fields([{ name: "primary_photo", maxCount: 1 }, { name: "hover_photo", maxCount: 1 }]),
  verifyCsrfStrict,
  async (req, res) => {
    const db = await getDb();
    const id = req.body.id ? toSafeInt(req.body.id, 0, 0, 100000) : 0;
    const sku = sanitizeText(req.body.sku, 40).toUpperCase();
    const title = sanitizeText(req.body.title, 120);
    const case_type = CASE_TYPES.some((t) => t.slug === req.body.case_type) ? req.body.case_type : "silicone";
    const mood_id = toSafeInt(req.body.mood_id, 1, 1, 1000);
    const brand_id = req.body.brand_id ? toSafeInt(req.body.brand_id, 0, 0, 10000) || null : null;
    const model_id = req.body.model_id ? toSafeInt(req.body.model_id, 0, 0, 10000) || null : null;
    const camera_cutout_group = sanitizeText(req.body.camera_cutout_group || "triple-square", 40);
    const price = toSafeInt(req.body.price, 499, 99, 25000);
    const compare_at_price = req.body.compare_at_price ? toSafeInt(req.body.compare_at_price, 0, 0, 30000) || null : null;
    const stock = toSafeInt(req.body.stock, 0, 0, 100000);
    const color_name = sanitizeText(req.body.color_name || "Plum", 60);
    const swatch_a = /^#[0-9a-fA-F]{6}$/.test(req.body.swatch_a || "") ? req.body.swatch_a : "#3B1C5A";
    const swatch_b = /^#[0-9a-fA-F]{6}$/.test(req.body.swatch_b || "") ? req.body.swatch_b : "#C8F560";
    const material = sanitizeText(req.body.material || "Polycarbonate & TPU", 120);
    const finish = sanitizeText(req.body.finish || "Matte", 80);
    const protection_level = sanitizeText(req.body.protection_level || "Raised Edge Protection", 80);
    const short_description = sanitizeText(req.body.short_description, 260);
    const description = sanitizeText(req.body.description, 2000);
    const is_bestseller = req.body.is_bestseller ? 1 : 0;
    const is_active = req.body.is_active ? 1 : 0;

    let image_url = sanitizeText(req.body.image_url || "/images/products/case-matte-minimal.png", 200);
    let hover_image_url = sanitizeText(req.body.hover_image_url || "", 200);

    if (req.files && req.files.primary_photo && req.files.primary_photo[0]) {
      image_url = `/images/products/${req.files.primary_photo[0].filename}`;
      clearImageCache();
    }
    if (req.files && req.files.hover_photo && req.files.hover_photo[0]) {
      hover_image_url = `/images/products/${req.files.hover_photo[0].filename}`;
      clearImageCache();
    }

    if (!sku || !title) {
      req.session.flash = { type: "error", message: "SKU and product title are required." };
      return res.redirect("/admin/products");
    }

    try {
      if (id > 0) {
        db.run(
          `UPDATE products SET
            sku=?, title=?, short_description=?, description=?, case_type=?, mood_id=?, brand_id=?, model_id=?,
            camera_cutout_group=?, price=?, compare_at_price=?, stock=?, color_name=?, swatch_a=?, swatch_b=?,
            material=?, finish=?, protection_level=?, image_url=?, hover_image_url=?,
            is_bestseller=?, is_active=?, updated_at=datetime('now')
           WHERE id=?`,
          [
            sku, title, short_description, description, case_type, mood_id, brand_id, model_id,
            camera_cutout_group, price, compare_at_price, stock, color_name, swatch_a, swatch_b,
            material, finish, protection_level, image_url, hover_image_url, is_bestseller, is_active, id
          ]
        );
        req.session.flash = { type: "success", message: `Updated product "${title}".` };
      } else {
        const slug = slugify(`${title}-${sku}-${Date.now().toString().slice(-4)}`);
        db.run(
          `INSERT INTO products (
            sku, title, slug, short_description, description, case_type, mood_id, brand_id, model_id,
            compatible_brands, camera_cutout_group, price, compare_at_price, stock, color_name, swatch_a, swatch_b,
            material, finish, protection_level, image_url, hover_image_url, is_bestseller, is_demo, is_representative_image, is_active
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'all', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, ?)`,
          [
            sku, title, slug, short_description, description, case_type, mood_id, brand_id, model_id,
            camera_cutout_group, price, compare_at_price, stock, color_name, swatch_a, swatch_b,
            material, finish, protection_level, image_url, hover_image_url, is_bestseller, is_active
          ]
        );
        req.session.flash = { type: "success", message: `Created product "${title}".` };
      }
    } catch (err) {
      req.session.flash = { type: "error", message: `Save failed: ${err.message}` };
    }
    res.redirect("/admin/products");
  }
);

router.post("/products/:id/delete", async (req, res) => {
  const db = await getDb();
  const id = toSafeInt(req.params.id, 0, 1, 100000);
  db.run("DELETE FROM products WHERE id = ?", [id]);
  req.session.flash = { type: "info", message: "Product deleted." };
  res.redirect("/admin/products");
});

// === STOCK MANAGER ===
router.get("/stock", async (req, res) => {
  const db = await getDb();
  const filter = sanitizeText(req.query.filter || "all", 20);
  let sql = `SELECT p.*, m.name AS mood_name FROM products p JOIN moods m ON m.id = p.mood_id`;
  if (filter === "low") sql += " WHERE p.stock <= 20 AND p.stock > 0";
  else if (filter === "out") sql += " WHERE p.stock = 0";
  sql += " ORDER BY p.stock ASC, p.title ASC";
  const products = db.all(sql);

  res.render("admin/stock", {
    products,
    filter,
    activeTab: "stock",
    seo: { title: "Manage Stock | Shravora Admin", description: "Update product stock levels.", keywords: "admin stock" }
  });
});

router.post("/stock/update", async (req, res) => {
  const db = await getDb();
  const id = toSafeInt(req.body.product_id, 0, 1, 100000);
  const stock = toSafeInt(req.body.stock, 0, 0, 100000);
  db.run("UPDATE products SET stock = ?, updated_at = datetime('now') WHERE id = ?", [stock, id]);
  req.session.flash = { type: "success", message: "Stock count updated." };
  res.redirect("/admin/stock");
});

// === MOODS MANAGER ===
router.get("/moods", async (req, res) => {
  const db = await getDb();
  const moods = db.all(
    `SELECT m.*, COUNT(p.id) AS product_count
     FROM moods m LEFT JOIN products p ON p.mood_id = m.id
     GROUP BY m.id ORDER BY m.sort_order ASC, m.name ASC`
  );
  res.render("admin/moods", {
    moods,
    activeTab: "moods",
    seo: { title: "Manage Moods | Shravora Admin", description: "Manage Shravora mood categories.", keywords: "admin moods" }
  });
});

router.post("/moods/save", async (req, res) => {
  const db = await getDb();
  const id = req.body.id ? toSafeInt(req.body.id, 0, 0, 1000) : 0;
  const name = sanitizeText(req.body.name, 40);
  const tagline = sanitizeText(req.body.tagline, 120);
  const description = sanitizeText(req.body.description, 300);
  const bg_color = /^#[0-9a-fA-F]{6}$/.test(req.body.bg_color || "") ? req.body.bg_color : "#EFE8F6";
  const text_color = /^#[0-9a-fA-F]{6}$/.test(req.body.text_color || "") ? req.body.text_color : "#3B1C5A";
  const accent_color = /^#[0-9a-fA-F]{6}$/.test(req.body.accent_color || "") ? req.body.accent_color : "#FF6B5E";
  const sort_order = toSafeInt(req.body.sort_order, 1, 0, 100);

  if (!name) {
    req.session.flash = { type: "error", message: "Mood name is required." };
    return res.redirect("/admin/moods");
  }
  const slug = slugify(name);
  try {
    if (id > 0) {
      db.run(
        `UPDATE moods SET name=?, slug=?, tagline=?, description=?, bg_color=?, text_color=?, accent_color=?, sort_order=? WHERE id=?`,
        [name, slug, tagline, description, bg_color, text_color, accent_color, sort_order, id]
      );
      req.session.flash = { type: "success", message: `Updated mood "${name}".` };
    } else {
      db.run(
        `INSERT INTO moods (name, slug, tagline, description, bg_color, text_color, accent_color, sort_order)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [name, slug, tagline, description, bg_color, text_color, accent_color, sort_order]
      );
      req.session.flash = { type: "success", message: `Added mood "${name}".` };
    }
  } catch (err) {
    req.session.flash = { type: "error", message: `Could not save mood: ${err.message}` };
  }
  res.redirect("/admin/moods");
});

router.post("/moods/:id/delete", async (req, res) => {
  const db = await getDb();
  const id = toSafeInt(req.params.id, 0, 1, 1000);
  const used = db.get("SELECT COUNT(*) AS cnt FROM products WHERE mood_id = ?", [id]).cnt;
  if (used > 0) {
    req.session.flash = { type: "error", message: `Cannot delete mood while ${used} product(s) use it. Reassign those products first.` };
    return res.redirect("/admin/moods");
  }
  db.run("DELETE FROM moods WHERE id = ?", [id]);
  req.session.flash = { type: "info", message: "Mood removed." };
  res.redirect("/admin/moods");
});

// === MODELS & BRANDS MANAGER ===
router.get("/models", async (req, res) => {
  const db = await getDb();
  const brands = db.all("SELECT * FROM brands ORDER BY sort_order ASC, name ASC");
  const models = db.all(
    `SELECT pm.*, b.name AS brand_name FROM phone_models pm JOIN brands b ON b.id = pm.brand_id
     ORDER BY b.sort_order ASC, pm.release_year DESC, pm.name ASC`
  );
  res.render("admin/models", {
    brands,
    models,
    cutoutGroups: CUTOUT_GROUPS,
    activeTab: "models",
    seo: { title: "Manage Phone Models | Shravora Admin", description: "Manage brands and phone models.", keywords: "admin models" }
  });
});

router.post("/brands/save", async (req, res) => {
  const db = await getDb();
  const name = sanitizeText(req.body.name, 50);
  if (!name) {
    req.session.flash = { type: "error", message: "Brand name is required." };
    return res.redirect("/admin/models");
  }
  try {
    db.run("INSERT INTO brands (name, slug, sort_order) VALUES (?, ?, 99)", [name, slugify(name)]);
    req.session.flash = { type: "success", message: `Added brand "${name}".` };
  } catch (err) {
    req.session.flash = { type: "error", message: `Brand already exists or invalid: ${err.message}` };
  }
  res.redirect("/admin/models");
});

router.post("/models/save", async (req, res) => {
  const db = await getDb();
  const id = req.body.id ? toSafeInt(req.body.id, 0, 0, 10000) : 0;
  const brand_id = toSafeInt(req.body.brand_id, 0, 1, 10000);
  const name = sanitizeText(req.body.name, 80);
  const release_year = toSafeInt(req.body.release_year, 2025, 2018, 2030);
  const camera_cutout_group = sanitizeText(req.body.camera_cutout_group || "triple-square", 40);
  const is_active = req.body.is_active ? 1 : 0;

  if (!name || !brand_id) {
    req.session.flash = { type: "error", message: "Brand and model name are required." };
    return res.redirect("/admin/models");
  }
  try {
    if (id > 0) {
      db.run(
        "UPDATE phone_models SET brand_id=?, name=?, slug=?, release_year=?, camera_cutout_group=?, is_active=? WHERE id=?",
        [brand_id, name, slugify(name), release_year, camera_cutout_group, is_active, id]
      );
      req.session.flash = { type: "success", message: `Updated model "${name}".` };
    } else {
      db.run(
        "INSERT INTO phone_models (brand_id, name, slug, release_year, camera_cutout_group, is_active) VALUES (?, ?, ?, ?, ?, 1)",
        [brand_id, name, slugify(name), release_year, camera_cutout_group]
      );
      req.session.flash = { type: "success", message: `Added model "${name}".` };
    }
  } catch (err) {
    req.session.flash = { type: "error", message: `Could not save model: ${err.message}` };
  }
  res.redirect("/admin/models");
});

router.post("/models/:id/delete", async (req, res) => {
  const db = await getDb();
  const id = toSafeInt(req.params.id, 0, 1, 10000);
  db.run("DELETE FROM phone_models WHERE id = ?", [id]);
  req.session.flash = { type: "info", message: "Model deleted." };
  res.redirect("/admin/models");
});

// === ORDERS MANAGER ===
router.get("/orders", async (req, res) => {
  const db = await getDb();
  const statusFilter = sanitizeText(req.query.status || "all", 20);
  let sql = "SELECT * FROM orders";
  const params = [];
  if (ORDER_STATUSES.includes(statusFilter)) {
    sql += " WHERE status = ?";
    params.push(statusFilter);
  }
  sql += " ORDER BY created_at DESC, id DESC";
  const orders = db.all(sql, params).map((o) => ({
    ...o,
    items: db.all("SELECT * FROM order_items WHERE order_id = ?", [o.id])
  }));

  res.render("admin/orders", {
    orders,
    statusFilter,
    statuses: ORDER_STATUSES,
    activeTab: "orders",
    seo: { title: "Manage Orders | Shravora Admin", description: "View and update order fulfillment status.", keywords: "admin orders" }
  });
});

router.post("/orders/:id/status", async (req, res) => {
  const db = await getDb();
  const id = toSafeInt(req.params.id, 0, 1, 1000000);
  const newStatus = sanitizeText(req.body.status, 20);
  if (!ORDER_STATUSES.includes(newStatus)) {
    req.session.flash = { type: "error", message: "Invalid order status." };
    return res.redirect("/admin/orders");
  }
  const order = db.get("SELECT * FROM orders WHERE id = ?", [id]);
  if (!order) return res.redirect("/admin/orders");

  db.transaction(() => {
    db.run("UPDATE orders SET status = ?, updated_at = datetime('now') WHERE id = ?", [newStatus, id]);
    // Restore stock if admin cancels a non-cancelled order
    if (newStatus === "cancelled" && order.status !== "cancelled") {
      const items = db.all("SELECT product_id, quantity FROM order_items WHERE order_id = ?", [id]);
      for (const item of items) {
        if (item.product_id) db.run("UPDATE products SET stock = stock + ? WHERE id = ?", [item.quantity, item.product_id]);
      }
    }
  });

  req.session.flash = { type: "success", message: `Order ${order.order_number} marked as "${newStatus}".` };
  res.redirect("/admin/orders");
});

module.exports = router;
