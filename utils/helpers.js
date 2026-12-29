const fs = require("fs");
const path = require("path");

const PUBLIC_DIR = path.join(__dirname, "..", "public");
const imageCache = new Map();

function imageExists(webPath) {
  if (!webPath || typeof webPath !== "string") return false;
  const normalized = webPath.startsWith("/") ? webPath.slice(1) : webPath;
  if (normalized.includes("..")) return false;
  const abs = path.join(PUBLIC_DIR, normalized);
  // Short-lived cache (5s in dev, 60s in prod) so newly dropped photos appear quickly
  const now = Date.now();
  const ttl = process.env.NODE_ENV === "production" ? 60000 : 3000;
  const cached = imageCache.get(abs);
  if (cached && now - cached.t < ttl) return cached.ok;
  const ok = fs.existsSync(abs);
  imageCache.set(abs, { ok, t: now });
  return ok;
}

function clearImageCache() {
  imageCache.clear();
}

function formatINR(amount) {
  const num = Number(amount || 0);
  return "₹" + num.toLocaleString("en-IN", { maximumFractionDigits: 0 });
}

function slugify(str) {
  return String(str || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function getShippingSummary(subtotal) {
  const threshold = Number(process.env.FREE_SHIPPING_THRESHOLD || 499);
  const fee = Number(process.env.STANDARD_SHIPPING_FEE || 49);
  const safeSubtotal = Math.max(0, Number(subtotal || 0));
  const qualifies = safeSubtotal >= threshold;
  const shipping = safeSubtotal === 0 ? 0 : qualifies ? 0 : fee;
  const remaining = Math.max(0, threshold - safeSubtotal);
  const progress = Math.min(100, Math.round((safeSubtotal / threshold) * 100));
  return {
    threshold,
    fee,
    subtotal: safeSubtotal,
    shipping,
    total: safeSubtotal + shipping,
    qualifies,
    remaining,
    progress,
    offerLabel: `Free shipping above ₹${threshold}`
  };
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(email || "").trim());
}

function isValidIndianPhone(phone) {
  const digits = String(phone || "").replace(/\D/g, "");
  return /^(?:91)?[6-9]\d{9}$/.test(digits);
}

function sanitizeText(str, maxLen = 500) {
  return String(str || "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim().slice(0, maxLen);
}

function toSafeInt(val, fallback = 0, min = 0, max = 1000000) {
  const parsed = Number.parseInt(val, 10);
  if (Number.isNaN(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

function safeJsonLd(obj) {
  return JSON.stringify(obj).replace(/</g, "\\u003c");
}

function escapeRegExp(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const CASE_TYPES = [
  { slug: "silicone", name: "Silicone", tagline: "Cloud-soft grip & playful shades", swatchA: "#E8F4D8", swatchB: "#C8F560" },
  { slug: "clear", name: "Clear", tagline: "Anti-yellow shine, show your phone", swatchA: "#F5F2FB", swatchB: "#E2DAF0" },
  { slug: "matte", name: "Matte", tagline: "Velvety anti-fingerprint finish", swatchA: "#EFE8F6", swatchB: "#3B1C5A" },
  { slug: "leather-look", name: "Leather-Look", tagline: "Pebbled vegan luxe with fine stitch", swatchA: "#F8E5E2", swatchB: "#FF6B5E" },
  { slug: "wallet", name: "Wallet", tagline: "Cards, cash & phone in one sleek snap", swatchA: "#EEDCD1", swatchB: "#6E3A5C" },
  { slug: "rugged", name: "Rugged", tagline: "Drop-tested bumpers for everyday chaos", swatchA: "#DCE6C8", swatchB: "#3B1C5A" }
];

const CUTOUT_GROUPS = [
  { code: "dual-diagonal", label: "Dual-Lens Diagonal Cutout" },
  { code: "triple-square", label: "Triple-Lens Square Island" },
  { code: "vertical-pill", label: "Vertical Pill / Stacked Lenses" },
  { code: "visor-bar", label: "Horizontal Camera Visor Bar" },
  { code: "ring-cluster", label: "Floating Ring Cluster" },
  { code: "glyph-dual", label: "Centered Dual-Lens Module" }
];

const ORDER_STATUSES = ["placed", "confirmed", "packed", "shipped", "delivered", "cancelled"];
const CANCELLABLE_STATUSES = ["placed", "confirmed", "packed"];

module.exports = {
  imageExists,
  clearImageCache,
  formatINR,
  slugify,
  getShippingSummary,
  isValidEmail,
  isValidIndianPhone,
  sanitizeText,
  toSafeInt,
  safeJsonLd,
  escapeRegExp,
  CASE_TYPES,
  CUTOUT_GROUPS,
  ORDER_STATUSES,
  CANCELLABLE_STATUSES
};
