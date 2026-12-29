const fs = require("fs");
const path = require("path");
const initSqlJs = require("sql.js");

const DB_PATH = path.resolve(process.env.DB_PATH || path.join(__dirname, "..", "data", "shravora.sqlite"));

let dbInstance = null;
let inTransaction = false;

function ensureDir(filePath) {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function persist() {
  if (!dbInstance || inTransaction) return;
  ensureDir(DB_PATH);
  const data = dbInstance.export();
  const buffer = Buffer.from(data);
  const tmpPath = DB_PATH + ".tmp";
  fs.writeFileSync(tmpPath, buffer);
  fs.renameSync(tmpPath, DB_PATH);
}

function initSchema(db) {
  db.run("PRAGMA foreign_keys = ON;");

  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      contact TEXT NOT NULL DEFAULT '',
      address TEXT NOT NULL DEFAULT '',
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'customer' CHECK(role IN ('customer', 'admin')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS moods (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      slug TEXT NOT NULL UNIQUE,
      tagline TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      bg_color TEXT NOT NULL DEFAULT '#EFE8F6',
      text_color TEXT NOT NULL DEFAULT '#3B1C5A',
      accent_color TEXT NOT NULL DEFAULT '#FF6B5E',
      icon TEXT NOT NULL DEFAULT '✦',
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS brands (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      slug TEXT NOT NULL UNIQUE,
      sort_order INTEGER NOT NULL DEFAULT 0
    );
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS phone_models (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      brand_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      slug TEXT NOT NULL,
      release_year INTEGER DEFAULT 2024,
      camera_cutout_group TEXT NOT NULL DEFAULT 'triple-square',
      is_active INTEGER NOT NULL DEFAULT 1,
      UNIQUE(brand_id, slug),
      FOREIGN KEY (brand_id) REFERENCES brands(id) ON DELETE CASCADE
    );
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sku TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      short_description TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      case_type TEXT NOT NULL CHECK(case_type IN ('silicone','clear','matte','leather-look','wallet','rugged')),
      mood_id INTEGER NOT NULL,
      brand_id INTEGER,
      model_id INTEGER,
      compatible_brands TEXT NOT NULL DEFAULT 'all',
      camera_cutout_group TEXT NOT NULL DEFAULT 'triple-square',
      price INTEGER NOT NULL,
      compare_at_price INTEGER,
      stock INTEGER NOT NULL DEFAULT 0,
      color_name TEXT NOT NULL DEFAULT 'Plum',
      swatch_a TEXT NOT NULL DEFAULT '#3B1C5A',
      swatch_b TEXT NOT NULL DEFAULT '#C8F560',
      material TEXT NOT NULL DEFAULT '',
      finish TEXT NOT NULL DEFAULT '',
      protection_level TEXT NOT NULL DEFAULT 'Raised Edge Protection',
      image_url TEXT NOT NULL,
      hover_image_url TEXT NOT NULL DEFAULT '',
      is_bestseller INTEGER NOT NULL DEFAULT 0,
      is_demo INTEGER NOT NULL DEFAULT 1,
      is_representative_image INTEGER NOT NULL DEFAULT 1,
      is_active INTEGER NOT NULL DEFAULT 1,
      rating REAL NOT NULL DEFAULT 0,
      review_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (mood_id) REFERENCES moods(id) ON DELETE RESTRICT,
      FOREIGN KEY (brand_id) REFERENCES brands(id) ON DELETE SET NULL,
      FOREIGN KEY (model_id) REFERENCES phone_models(id) ON DELETE SET NULL
    );
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS wishlist (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(user_id, product_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
    );
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS cart_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL,
      model_id INTEGER,
      quantity INTEGER NOT NULL DEFAULT 1 CHECK(quantity > 0),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
      FOREIGN KEY (model_id) REFERENCES phone_models(id) ON DELETE SET NULL
    );
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_number TEXT NOT NULL UNIQUE,
      user_id INTEGER NOT NULL,
      subtotal INTEGER NOT NULL,
      shipping_fee INTEGER NOT NULL,
      discount_amount INTEGER NOT NULL DEFAULT 0,
      offer_applied TEXT NOT NULL DEFAULT '',
      total_amount INTEGER NOT NULL,
      payment_method TEXT NOT NULL DEFAULT 'COD',
      status TEXT NOT NULL DEFAULT 'placed' CHECK(status IN ('placed','confirmed','packed','shipped','delivered','cancelled')),
      shipping_name TEXT NOT NULL,
      shipping_email TEXT NOT NULL,
      shipping_contact TEXT NOT NULL,
      shipping_address TEXT NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      cancelled_reason TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL,
      product_id INTEGER,
      product_title TEXT NOT NULL,
      product_slug TEXT NOT NULL DEFAULT '',
      case_type TEXT NOT NULL DEFAULT '',
      selected_brand TEXT NOT NULL DEFAULT '',
      selected_model TEXT NOT NULL DEFAULT '',
      image_url TEXT NOT NULL DEFAULT '',
      unit_price INTEGER NOT NULL,
      quantity INTEGER NOT NULL,
      line_total INTEGER NOT NULL,
      FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL
    );
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS blogs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      excerpt TEXT NOT NULL,
      content TEXT NOT NULL,
      author TEXT NOT NULL DEFAULT 'Shravora Editorial',
      category TEXT NOT NULL DEFAULT 'Style Guide',
      tags TEXT NOT NULL DEFAULT '',
      cover_image TEXT NOT NULL DEFAULT '/images/blog/blog-mood-guide.png',
      swatch_a TEXT NOT NULL DEFAULT '#3B1C5A',
      swatch_b TEXT NOT NULL DEFAULT '#FF6B5E',
      read_time_minutes INTEGER NOT NULL DEFAULT 4,
      meta_title TEXT NOT NULL DEFAULT '',
      meta_description TEXT NOT NULL DEFAULT '',
      is_published INTEGER NOT NULL DEFAULT 1,
      published_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  db.run(`CREATE INDEX IF NOT EXISTS idx_products_mood ON products(mood_id);`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_products_type ON products(case_type);`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_products_active ON products(is_active);`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_models_brand ON phone_models(brand_id);`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id);`);
}

async function getDb() {
  if (dbInstance) return api;
  const SQL = await initSqlJs();
  ensureDir(DB_PATH);
  if (fs.existsSync(DB_PATH)) {
    const fileBuf = fs.readFileSync(DB_PATH);
    dbInstance = new SQL.Database(fileBuf);
  } else {
    dbInstance = new SQL.Database();
  }
  initSchema(dbInstance);
  persist();
  return api;
}

function normalizeParams(params) {
  if (!params) return [];
  if (Array.isArray(params)) return params.map((v) => (v === undefined ? null : v));
  return [params];
}

const api = {
  all(sql, params = []) {
    const stmt = dbInstance.prepare(sql);
    try {
      stmt.bind(normalizeParams(params));
      const rows = [];
      while (stmt.step()) {
        rows.push(stmt.getAsObject());
      }
      return rows;
    } finally {
      stmt.free();
    }
  },

  get(sql, params = []) {
    const stmt = dbInstance.prepare(sql);
    try {
      stmt.bind(normalizeParams(params));
      if (stmt.step()) {
        return stmt.getAsObject();
      }
      return null;
    } finally {
      stmt.free();
    }
  },

  run(sql, params = []) {
    const stmt = dbInstance.prepare(sql);
    try {
      stmt.bind(normalizeParams(params));
      stmt.step();
    } finally {
      stmt.free();
    }
    const lastIdRow = this.get("SELECT last_insert_rowid() AS id");
    const changesRow = this.get("SELECT changes() AS changes");
    persist();
    return {
      lastInsertRowid: lastIdRow ? Number(lastIdRow.id) : 0,
      changes: changesRow ? Number(changesRow.changes) : 0
    };
  },

  exec(sql) {
    dbInstance.run(sql);
    persist();
  },

  transaction(fn) {
    if (!dbInstance) throw new Error("Database not initialized");
    const wasInTx = inTransaction;
    if (!wasInTx) {
      dbInstance.run("BEGIN TRANSACTION;");
      inTransaction = true;
    }
    try {
      const result = fn();
      if (!wasInTx) {
        dbInstance.run("COMMIT;");
        inTransaction = false;
        persist();
      }
      return result;
    } catch (err) {
      if (!wasInTx) {
        try { dbInstance.run("ROLLBACK;"); } catch (_) {}
        inTransaction = false;
      }
      throw err;
    }
  },

  getDbPath() {
    return DB_PATH;
  },

  persist
};

module.exports = { getDb };
