const express = require("express");
const { getDb } = require("../db/database");
const { requireAuth } = require("../middleware/auth");
const { getShippingSummary, toSafeInt, sanitizeText, isValidEmail, isValidIndianPhone } = require("../utils/helpers");

const router = express.Router();

function loadCart(db, userId) {
  const items = db.all(
    `SELECT c.id AS cart_id, c.quantity, c.model_id,
            p.id AS product_id, p.title, p.slug, p.case_type, p.price, p.stock,
            p.image_url, p.swatch_a, p.swatch_b, p.color_name, p.camera_cutout_group,
            m.name AS mood_name,
            COALESCE(pm.name, pm_def.name, 'Universal Model') AS selected_model,
            COALESCE(b.name, b_def.name, '') AS selected_brand
     FROM cart_items c
     JOIN products p ON p.id = c.product_id
     JOIN moods m ON m.id = p.mood_id
     LEFT JOIN phone_models pm ON pm.id = c.model_id
     LEFT JOIN brands b ON b.id = pm.brand_id
     LEFT JOIN phone_models pm_def ON pm_def.id = p.model_id
     LEFT JOIN brands b_def ON b_def.id = p.brand_id
     WHERE c.user_id = ? AND p.is_active = 1
     ORDER BY c.created_at DESC`,
    [userId]
  );
  const subtotal = items.reduce((sum, i) => sum + Number(i.price) * Number(i.quantity), 0);
  const summary = getShippingSummary(subtotal);
  return { items, summary };
}

// === WISHLIST ===
router.get("/wishlist", requireAuth, async (req, res) => {
  const db = await getDb();
  const items = db.all(
    `SELECT w.id AS wishlist_id, p.*, m.name AS mood_name, m.slug AS mood_slug, m.bg_color AS mood_bg, m.text_color AS mood_text,
            pm.name AS model_name, b.name AS brand_name
     FROM wishlist w
     JOIN products p ON p.id = w.product_id
     JOIN moods m ON m.id = p.mood_id
     LEFT JOIN phone_models pm ON pm.id = p.model_id
     LEFT JOIN brands b ON b.id = p.brand_id
     WHERE w.user_id = ? AND p.is_active = 1
     ORDER BY w.created_at DESC`,
    [req.session.user.id]
  );

  res.render("wishlist", {
    items,
    seo: {
      title: "My Wishlist | Shravora",
      description: "Your saved Shravora phone cases ready to move to cart.",
      keywords: "shravora wishlist, saved phone cases"
    }
  });
});

router.post("/wishlist/toggle", requireAuth, async (req, res) => {
  const db = await getDb();
  const productId = toSafeInt(req.body.product_id, 0, 1, 100000);
  const product = db.get("SELECT id, title FROM products WHERE id = ? AND is_active = 1", [productId]);
  if (!product) {
    const wantsJson = req.headers.accept && req.headers.accept.includes("application/json");
    if (wantsJson) return res.status(404).json({ error: "Product not found" });
    return res.redirect("/shop");
  }

  const existing = db.get("SELECT id FROM wishlist WHERE user_id = ? AND product_id = ?", [req.session.user.id, productId]);
  let saved = false;
  if (existing) {
    db.run("DELETE FROM wishlist WHERE id = ?", [existing.id]);
    saved = false;
  } else {
    db.run("INSERT INTO wishlist (user_id, product_id) VALUES (?, ?)", [req.session.user.id, productId]);
    saved = true;
  }

  const count = db.get("SELECT COUNT(*) AS cnt FROM wishlist WHERE user_id = ?", [req.session.user.id]).cnt;
  const wantsJson = req.headers.accept && req.headers.accept.includes("application/json");
  if (wantsJson) return res.json({ ok: true, saved, wishlistCount: count });

  req.session.flash = {
    type: "success",
    message: saved ? `Saved "${product.title}" to your wishlist.` : `Removed "${product.title}" from your wishlist.`
  };
  const back = req.get("Referer") || "/wishlist";
  res.redirect(back.startsWith("/") || back.startsWith(res.locals.siteUrl) ? back : "/wishlist");
});

// === CART ===
router.get("/cart", requireAuth, async (req, res) => {
  const db = await getDb();
  const { items, summary } = loadCart(db, req.session.user.id);
  res.render("cart", {
    items,
    summary,
    seo: {
      title: "Shopping Cart | Shravora",
      description: "Review your Shravora phone cases and unlock free shipping above ₹499.",
      keywords: "shravora cart, phone case checkout"
    }
  });
});

router.post("/cart/add", requireAuth, async (req, res) => {
  const db = await getDb();
  const productId = toSafeInt(req.body.product_id, 0, 1, 100000);
  const qty = toSafeInt(req.body.quantity, 1, 1, 10);
  let modelId = req.body.model_id ? toSafeInt(req.body.model_id, 0, 0, 100000) : null;

  const product = db.get("SELECT * FROM products WHERE id = ? AND is_active = 1", [productId]);
  if (!product) {
    req.session.flash = { type: "error", message: "That product is no longer available." };
    return res.redirect("/shop");
  }
  if (product.stock <= 0) {
    req.session.flash = { type: "error", message: `"${product.title}" is currently out of stock.` };
    return res.redirect(`/product/${product.slug}`);
  }

  if (!modelId) modelId = product.model_id || null;
  if (modelId) {
    const validModel = db.get("SELECT id FROM phone_models WHERE id = ?", [modelId]);
    if (!validModel) modelId = product.model_id || null;
  }

  const existing = db.get(
    "SELECT * FROM cart_items WHERE user_id = ? AND product_id = ? AND COALESCE(model_id, 0) = COALESCE(?, 0)",
    [req.session.user.id, productId, modelId]
  );

  if (existing) {
    const newQty = Math.min(product.stock, Math.min(10, Number(existing.quantity) + qty));
    db.run("UPDATE cart_items SET quantity = ?, updated_at = datetime('now') WHERE id = ?", [newQty, existing.id]);
  } else {
    const safeQty = Math.min(product.stock, qty);
    db.run("INSERT INTO cart_items (user_id, product_id, model_id, quantity) VALUES (?, ?, ?, ?)", [
      req.session.user.id, productId, modelId, safeQty
    ]);
  }

  const wantsJson = req.headers.accept && req.headers.accept.includes("application/json");
  if (wantsJson) {
    const row = db.get("SELECT COALESCE(SUM(quantity), 0) AS cnt FROM cart_items WHERE user_id = ?", [req.session.user.id]);
    return res.json({ ok: true, cartCount: Number(row.cnt) });
  }

  req.session.flash = { type: "success", message: `Added "${product.title}" to your cart!` };
  res.redirect(req.body.buy_now === "1" ? "/checkout" : "/cart");
});

router.post("/cart/update", requireAuth, async (req, res) => {
  const db = await getDb();
  const cartId = toSafeInt(req.body.cart_id, 0, 1, 1000000);
  const qty = toSafeInt(req.body.quantity, 1, 0, 10);

  const row = db.get(
    `SELECT c.*, p.stock, p.title FROM cart_items c JOIN products p ON p.id = c.product_id
     WHERE c.id = ? AND c.user_id = ?`,
    [cartId, req.session.user.id]
  );
  if (!row) return res.redirect("/cart");

  if (qty <= 0) {
    db.run("DELETE FROM cart_items WHERE id = ?", [cartId]);
    req.session.flash = { type: "info", message: `Removed "${row.title}" from your cart.` };
  } else {
    const clamped = Math.min(row.stock, qty);
    db.run("UPDATE cart_items SET quantity = ?, updated_at = datetime('now') WHERE id = ?", [clamped, cartId]);
    if (qty > row.stock) {
      req.session.flash = { type: "info", message: `Only ${row.stock} left in stock for "${row.title}".` };
    }
  }
  res.redirect("/cart");
});

router.post("/cart/remove", requireAuth, async (req, res) => {
  const db = await getDb();
  const cartId = toSafeInt(req.body.cart_id, 0, 1, 1000000);
  db.run("DELETE FROM cart_items WHERE id = ? AND user_id = ?", [cartId, req.session.user.id]);
  req.session.flash = { type: "info", message: "Item removed from cart." };
  res.redirect("/cart");
});

// === CHECKOUT (COD + Working Free Shipping Above ₹499 Offer) ===
router.get("/checkout", requireAuth, async (req, res) => {
  const db = await getDb();
  const { items, summary } = loadCart(db, req.session.user.id);
  if (!items.length) {
    req.session.flash = { type: "info", message: "Your cart is empty. Pick a case to check out!" };
    return res.redirect("/shop");
  }
  const user = db.get("SELECT id, name, email, contact, address FROM users WHERE id = ?", [req.session.user.id]);

  res.render("checkout", {
    items,
    summary,
    form: {
      shipping_name: user.name,
      shipping_email: user.email,
      shipping_contact: user.contact,
      shipping_address: user.address,
      notes: ""
    },
    errors: [],
    seo: {
      title: "Checkout — Cash on Delivery | Shravora",
      description: "Complete your Shravora demo order with Cash on Delivery. Free shipping automatically applied above ₹499.",
      keywords: "shravora checkout, cash on delivery india"
    }
  });
});

router.post("/checkout", requireAuth, async (req, res) => {
  const db = await getDb();
  const { items, summary } = loadCart(db, req.session.user.id);
  if (!items.length) {
    req.session.flash = { type: "info", message: "Your cart is empty." };
    return res.redirect("/shop");
  }

  const shipping_name = sanitizeText(req.body.shipping_name, 80);
  const shipping_email = sanitizeText(req.body.shipping_email, 120).toLowerCase();
  const shipping_contact = sanitizeText(req.body.shipping_contact, 20);
  const shipping_address = sanitizeText(req.body.shipping_address, 350);
  const notes = sanitizeText(req.body.notes || "", 250);
  const payment_method = req.body.payment_method === "COD" ? "COD" : "COD";

  const errors = [];
  if (shipping_name.length < 2) errors.push("Please enter the recipient's full name.");
  if (!isValidEmail(shipping_email)) errors.push("Please enter a valid email for order updates.");
  if (!isValidIndianPhone(shipping_contact)) errors.push("Please enter a valid 10-digit Indian mobile number.");
  if (shipping_address.length < 10) errors.push("Please enter a complete delivery address with pincode.");

  // Verify stock availability before placing order
  for (const item of items) {
    if (item.stock < item.quantity) {
      errors.push(`"${item.title}" only has ${item.stock} unit(s) left. Please update your cart.`);
    }
  }

  if (errors.length) {
    return res.status(400).render("checkout", {
      items,
      summary,
      form: { shipping_name, shipping_email, shipping_contact, shipping_address, notes },
      errors,
      seo: { title: "Checkout | Shravora", description: "Checkout.", keywords: "shravora checkout" }
    });
  }

  const cleanContact = shipping_contact.replace(/\D/g, "").slice(-10);
  const orderNumber = `SHV-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}`;
  const offerApplied = summary.qualifies ? `Free shipping above ₹${summary.threshold}` : "";

  let createdOrderId = 0;
  try {
    db.transaction(() => {
      const ord = db.run(
        `INSERT INTO orders (
          order_number, user_id, subtotal, shipping_fee, discount_amount, offer_applied, total_amount,
          payment_method, status, shipping_name, shipping_email, shipping_contact, shipping_address, notes
        ) VALUES (?, ?, ?, ?, 0, ?, ?, ?, 'placed', ?, ?, ?, ?, ?)`,
        [
          orderNumber, req.session.user.id, summary.subtotal, summary.shipping, offerApplied,
          summary.total, payment_method, shipping_name, shipping_email, cleanContact, shipping_address, notes
        ]
      );
      createdOrderId = ord.lastInsertRowid;

      for (const item of items) {
        const lineTotal = Number(item.price) * Number(item.quantity);
        db.run(
          `INSERT INTO order_items (
            order_id, product_id, product_title, product_slug, case_type, selected_brand, selected_model,
            image_url, unit_price, quantity, line_total
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            createdOrderId, item.product_id, item.title, item.slug, item.case_type,
            item.selected_brand, item.selected_model, item.image_url, item.price, item.quantity, lineTotal
          ]
        );
        const upd = db.run(
          "UPDATE products SET stock = stock - ? WHERE id = ? AND stock >= ?",
          [item.quantity, item.product_id, item.quantity]
        );
        if (upd.changes === 0) {
          throw new Error(`Insufficient stock for ${item.title}`);
        }
      }

      db.run("DELETE FROM cart_items WHERE user_id = ?", [req.session.user.id]);
    });
  } catch (err) {
    req.session.flash = { type: "error", message: err.message || "Could not place your order. Please try again." };
    return res.redirect("/cart");
  }

  req.session.flash = {
    type: "success",
    message: `Order ${orderNumber} placed with Cash on Delivery!${summary.qualifies ? " Free shipping offer applied." : ""}`
  };
  res.redirect(`/order-success/${orderNumber}`);
});

router.get("/order-success/:orderNumber", requireAuth, async (req, res) => {
  const db = await getDb();
  const orderNumber = sanitizeText(req.params.orderNumber, 40);
  const order = db.get("SELECT * FROM orders WHERE order_number = ? AND user_id = ?", [orderNumber, req.session.user.id]);
  if (!order) return res.redirect("/account");
  const items = db.all("SELECT * FROM order_items WHERE order_id = ?", [order.id]);

  res.render("order-success", {
    order,
    items,
    seo: {
      title: `Order Confirmed ${order.order_number} | Shravora`,
      description: "Thank you for your Shravora Cash on Delivery demo order.",
      keywords: "order confirmation shravora"
    }
  });
});

module.exports = router;
