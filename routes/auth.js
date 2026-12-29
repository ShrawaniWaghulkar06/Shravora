const express = require("express");
const { getDb } = require("../db/database");
const { sha1Hash, verifyPassword } = require("../utils/hash");
const { isValidEmail, isValidIndianPhone, sanitizeText, CANCELLABLE_STATUSES } = require("../utils/helpers");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();

router.get("/register", (req, res) => {
  if (req.session.user) return res.redirect("/account");
  res.render("auth/register", {
    form: {},
    errors: [],
    seo: {
      title: "Create Account | Shravora",
      description: "Register on Shravora to save your wishlist, track orders, and check out faster with Cash on Delivery.",
      keywords: "shravora register, create account"
    }
  });
});

router.post("/register", async (req, res) => {
  const db = await getDb();
  const name = sanitizeText(req.body.name, 80);
  const email = sanitizeText(req.body.email, 120).toLowerCase();
  const contact = sanitizeText(req.body.contact, 20);
  const address = sanitizeText(req.body.address, 300);
  const password = String(req.body.password || "");
  const confirmPassword = String(req.body.confirm_password || password);

  const errors = [];
  if (name.length < 2) errors.push("Please enter your full name (at least 2 characters).");
  if (!isValidEmail(email)) errors.push("Please enter a valid email address.");
  if (!isValidIndianPhone(contact)) errors.push("Please enter a valid 10-digit Indian mobile number.");
  if (address.length < 10) errors.push("Please enter your full delivery address (at least 10 characters).");
  if (password.length < 6) errors.push("Password must be at least 6 characters long.");
  if (password !== confirmPassword) errors.push("Passwords do not match.");

  const existing = email ? db.get("SELECT id FROM users WHERE email = ?", [email]) : null;
  if (existing) errors.push("An account with this email already exists. Please log in instead.");

  if (errors.length) {
    return res.status(400).render("auth/register", {
      form: { name, email, contact, address },
      errors,
      seo: { title: "Create Account | Shravora", description: "Register on Shravora.", keywords: "shravora register" }
    });
  }

  const cleanContact = contact.replace(/\D/g, "").slice(-10);
  const result = db.run(
    "INSERT INTO users (name, email, contact, address, password_hash, role) VALUES (?, ?, ?, ?, ?, 'customer')",
    [name, email, cleanContact, address, sha1Hash(password)]
  );

  req.session.user = {
    id: result.lastInsertRowid,
    name,
    email,
    contact: cleanContact,
    address,
    role: "customer"
  };
  req.session.flash = { type: "success", message: `Welcome to Shravora, ${name}! Free shipping unlocks automatically above ₹499.` };
  const dest = req.session.returnTo || "/";
  delete req.session.returnTo;
  res.redirect(dest);
});

router.get("/login", (req, res) => {
  if (req.session.user) {
    return res.redirect(req.session.user.role === "admin" ? "/admin" : "/account");
  }
  res.render("auth/login", {
    email: "",
    error: "",
    seo: {
      title: "Log In | Shravora",
      description: "Log in to your Shravora account to manage your wishlist, cart, and Cash on Delivery orders.",
      keywords: "shravora login, sign in"
    }
  });
});

router.post("/login", async (req, res) => {
  const db = await getDb();
  const email = sanitizeText(req.body.email, 120).toLowerCase();
  const password = String(req.body.password || "");

  if (!isValidEmail(email) || !password) {
    return res.status(400).render("auth/login", {
      email,
      error: "Please enter a valid email and password.",
      seo: { title: "Log In | Shravora", description: "Log in to Shravora.", keywords: "shravora login" }
    });
  }

  const user = db.get("SELECT * FROM users WHERE email = ?", [email]);
  if (!user || !verifyPassword(password, user.password_hash)) {
    return res.status(401).render("auth/login", {
      email,
      error: "Incorrect email or password. Please try again.",
      seo: { title: "Log In | Shravora", description: "Log in to Shravora.", keywords: "shravora login" }
    });
  }

  req.session.user = {
    id: user.id,
    name: user.name,
    email: user.email,
    contact: user.contact,
    address: user.address,
    role: user.role
  };
  req.session.flash = { type: "success", message: `Welcome back, ${user.name}!` };
  const dest = req.session.returnTo || (user.role === "admin" ? "/admin" : "/account");
  delete req.session.returnTo;
  res.redirect(dest);
});

router.post("/logout", (req, res) => {
  req.session.destroy(() => {
    res.clearCookie("connect.sid");
    res.redirect("/");
  });
});

// Account overview + order history
router.get("/account", requireAuth, async (req, res) => {
  const db = await getDb();
  const user = db.get("SELECT id, name, email, contact, address, role, created_at FROM users WHERE id = ?", [req.session.user.id]);
  const orders = db.all(
    "SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC, id DESC",
    [req.session.user.id]
  );

  const ordersWithItems = orders.map((o) => {
    const items = db.all("SELECT * FROM order_items WHERE order_id = ?", [o.id]);
    return {
      ...o,
      items,
      canCancel: CANCELLABLE_STATUSES.includes(o.status)
    };
  });

  const wishlistCount = db.get("SELECT COUNT(*) AS cnt FROM wishlist WHERE user_id = ?", [req.session.user.id]).cnt;

  res.render("account", {
    profile: user,
    orders: ordersWithItems,
    wishlistCount,
    seo: {
      title: "My Account & Order History | Shravora",
      description: "Manage your Shravora profile, view orders, and cancel pending shipments.",
      keywords: "shravora account, order history"
    }
  });
});

// Update profile
router.post("/account/profile", requireAuth, async (req, res) => {
  const db = await getDb();
  const name = sanitizeText(req.body.name, 80);
  const contact = sanitizeText(req.body.contact, 20);
  const address = sanitizeText(req.body.address, 300);

  if (name.length < 2 || !isValidIndianPhone(contact) || address.length < 10) {
    req.session.flash = { type: "error", message: "Please provide a valid name, 10-digit Indian phone number, and full address." };
    return res.redirect("/account");
  }
  const cleanContact = contact.replace(/\D/g, "").slice(-10);
  db.run("UPDATE users SET name = ?, contact = ?, address = ? WHERE id = ?", [name, cleanContact, address, req.session.user.id]);
  req.session.user.name = name;
  req.session.user.contact = cleanContact;
  req.session.user.address = address;
  req.session.flash = { type: "success", message: "Your profile details were updated." };
  res.redirect("/account");
});

// Cancel order before shipping
router.post("/orders/:id/cancel", requireAuth, async (req, res) => {
  const db = await getDb();
  const orderId = Number.parseInt(req.params.id, 10);
  const reason = sanitizeText(req.body.reason || "Cancelled by customer before shipping", 200);

  const order = db.get("SELECT * FROM orders WHERE id = ? AND user_id = ?", [orderId, req.session.user.id]);
  if (!order) {
    req.session.flash = { type: "error", message: "Order not found." };
    return res.redirect("/account");
  }

  if (!CANCELLABLE_STATUSES.includes(order.status)) {
    req.session.flash = {
      type: "error",
      message: `Order ${order.order_number} can no longer be cancelled because its status is "${order.status}".`
    };
    return res.redirect("/account");
  }

  db.transaction(() => {
    db.run(
      "UPDATE orders SET status = 'cancelled', cancelled_reason = ?, updated_at = datetime('now') WHERE id = ?",
      [reason, order.id]
    );
    const items = db.all("SELECT product_id, quantity FROM order_items WHERE order_id = ?", [order.id]);
    for (const item of items) {
      if (item.product_id) {
        db.run("UPDATE products SET stock = stock + ? WHERE id = ?", [item.quantity, item.product_id]);
      }
    }
  });

  req.session.flash = { type: "success", message: `Order ${order.order_number} has been cancelled and stock restored.` };
  res.redirect("/account");
});

module.exports = router;
