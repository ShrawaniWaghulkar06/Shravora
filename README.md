# Shravora — Mood-First Phone Case E-Commerce Store (India)

A vibrant, mobile-responsive full-stack e-commerce web app built for **Shravora** using **Node.js, Express, EJS, Tailwind CSS, vanilla JS, and SQLite (`sql.js`)**, ready to deploy on **Render**.

## Brand Visual Identity
- **Deep Plum:** `#3B1C5A`
- **Lime:** `#C8F560`
- **Coral:** `#FF6B5E`
- **Cream:** `#FFF8F0`
- **Typography:** Bold rounded headings (`Fredoka`) + clean body font (`Plus Jakarta Sans`)
- **Logo:** Original SVG emblem & wordmark at `public/images/shravora-logo.svg` + favicon at `public/images/favicon.svg`

---

## Features Implemented
- **Home Page:** Split hero ("Dress Your Phone") with floating case stage, **Shop by Mood** (Calm, Bold, Cute, Minimal, Retro), cascading **Phone Finder** (brand → model), **6 round category tiles** (silicone, clear, matte, leather-look, wallet, rugged), **Best Sellers** with hover second-view (labelled *Demo* + *Representative image*), **single offer banner** ("Free shipping above ₹499"), **Blog preview**, and footer.
- **Full Demo Catalog:**
  - **10 brands** with **4+ popular models each** (**42 models** total): Apple, Samsung, OnePlus, Xiaomi, Realme, Vivo, Oppo, Motorola, Google Pixel, Nothing.
  - **54 seeded demo products** across all 6 case types and all 5 moods.
  - Honest **Representative image** labeling and dynamic camera cutout fit notices per selected model.
- **Shop & Product Pages:** Keyword search, filters for brand, model, case type, mood, and min/max price, sorting, wishlist toggle, and brand/model picker before Add to Cart.
- **Auth, Wishlist, Cart & Checkout:**
  - Registration (`name`, `email`, `contact`, `address`, `password`), Login/Logout.
  - Wishlist with AJAX heart toggle & Move to Cart.
  - Persistent Cart with live **Free shipping above ₹499** progress bar.
  - **Cash on Delivery (COD)** checkout where free shipping above ₹499 is actually calculated and saved on the order (`shipping_fee = 0` when subtotal ≥ ₹499, else `₹49`).
  - Order history + **Cancel before shipping** (allowed for `placed`, `confirmed`, `packed`; restores product stock!).
- **Admin Panel (`/admin`):**
  - Dashboard KPIs, low-stock alerts, mood breakdown.
  - **Products CRUD** + optional studio photo upload (`multer`, PNG/JPG/WebP up to 4 MB).
  - **Stock manager** with inline updates and low/out-of-stock filters.
  - **Moods CRUD**, **Brands & Models CRUD**, and **Orders fulfillment status manager**.
- **Blogs & SEO:**
  - **6 original SEO blog posts** (`/blogs` and `/blogs/:slug`).
  - Dynamic meta `title`, `description`, `keywords`, canonical URL, Open Graph/Twitter tags, JSON-LD structured data (`Organization`, `WebSite`, `Product`, `Article`, `BreadcrumbList`).
  - Dynamic `/sitemap.xml` and `/robots.txt` powered by `SITE_URL`.
  - `GOOGLE_SITE_VERIFICATION` meta tag support.
- **Legal & Security:**
  - `/terms`, `/privacy`, `/cookies`, `/gdpr` pages.
  - Cookie consent banner with **Accept** / **Reject** (re-openable from footer).
  - **SHA-1** password hashing *(strictly per project requirement — see warning below)*.
  - Server-side validation, **parameterised SQL queries** everywhere, synchronizer-token **CSRF protection** on every POST route, and **Helmet** security headers.

---

## Demo Login Credentials
| Role | Email | Password | Source |
|------|-------|----------|--------|
| **Admin** | `admin@gmail.com` | `admin@123` | `ADMIN_EMAIL` / `ADMIN_PASSWORD` env vars |
| **Customer** | `priya@example.com` | `demo1234` | Seeded demo account (includes 1 sample order) |

---

## Local Setup
```bash
npm install
cp .env.example .env
npm run build:css
npm run seed   # Optional: server auto-seeds on first start if DB is empty
npm start
```
Open `http://localhost:3000`.

### Windows PowerShell Note
If `npm` is blocked by execution policy in PowerShell, use `npm.cmd`:
```powershell
npm.cmd install
npm.cmd run build
npm.cmd start
```

---

## Environment Variables (`.env`)
| Variable | Description | Default |
|----------|-------------|---------|
| `PORT` | Server port | `3000` |
| `NODE_ENV` | `development` or `production` | `development` |
| `SITE_URL` | Canonical site URL for SEO, sitemap & robots.txt | `http://localhost:3000` |
| `SESSION_SECRET` | Express session secret (set long random string in prod) | dev value |
| `ADMIN_EMAIL` | Seeded admin email | `admin@gmail.com` |
| `ADMIN_PASSWORD` | Seeded admin password | `admin@123` |
| `ADMIN_NAME` | Seeded admin display name | `Shravora Admin` |
| `GOOGLE_SITE_VERIFICATION` | Google Search Console verification token | empty |
| `DB_PATH` | SQLite file path | `./data/shravora.sqlite` |
| `FREE_SHIPPING_THRESHOLD` | Free shipping offer minimum (₹) | `499` |
| `STANDARD_SHIPPING_FEE` | Delivery fee below threshold (₹) | `49` |

---

## Photorealistic Studio Images to Provide
Image generation returned a quota/capacity error (`HTTP 429 RESOURCE_EXHAUSTED`) during build, so **no cartoon or SVG product drawings were added**. Instead, Shravora automatically renders clean studio color-swatch frames showing the exact expected filename until you drop your photorealistic PNG/JPG/WebP photos into the folders below (or upload them via **Admin → Products**). Once a file is placed, refresh the page and it renders automatically!

### 1. Hero Banner
- `public/images/hero-cases.png` — Floating arrangement of 5 vibrant cases (plum matte, lime wavy silicone, coral leather-look, warped checkerboard retro, pressed-daisy clear) on `#FFF8F0` cream studio background, zero logos/text.

### 2. Product Studio Photos (`public/images/products/`)
- `case-silicone-calm.png` — Soft sage & lavender marbled liquid silicone case
- `case-silicone-bold.png` — Electric lime & deep plum wavy-edge silicone case
- `case-clear-cute.png` — Crystal clear TPU case with original daisy & coral confetti
- `case-clear-minimal.png` — Ultra-clear anti-yellowing case with frosted plum rim
- `case-matte-bold.png` — Vibrant coral, plum & lime abstract swirl matte case
- `case-matte-minimal.png` — Deep plum ultra-slim velvety matte hard case
- `case-leather-calm.png` — Warm sand-taupe pebbled vegan leather-look case
- `case-leather-retro.png` — Terracotta-coral & deep plum two-tone stitched leather-look case
- `case-wallet-minimal.png` — Deep plum & cream flip wallet case with card slots
- `case-wallet-retro.png` — Saddle-tan & coral stitched snap-flap wallet case
- `case-rugged-bold.png` — Deep plum & electric lime dual-layer rugged armor case
- `case-retro-checker.png` — Warped checkerboard cream, coral & plum glossy/matte case
- `case-cute-pastel.png` — Buttercream, lilac & coral scalloped wavy silicone case

### 3. Second-View Hover Photos (`public/images/products/`)
- `alt-camera-edge.png` — Close-up macro of raised camera bezel & matte side buttons
- `alt-flatlay-lifestyle.png` — Overhead desk flatlay lifestyle shot on cream stone
- `alt-leather-interior.png` — Angled view of microfiber lining & wallet card slots
- `alt-rugged-grip.png` — Side-profile shot showing reinforced lime bumper corners

### 4. Blog Cover Images (`public/images/blog/`)
- `blog-mood-guide.png`
- `blog-material-compare.png`
- `blog-camera-fit.png`
- `blog-care-tips.png`
- `blog-top-phones.png`
- `blog-monsoon-guide.png`

---

## Deploying on Render
1. Push this project to a GitHub repository.
2. On Render, click **New → Blueprint** and select the repo (`render.yaml` is pre-configured), OR create a **Web Service**:
   - **Build Command:** `npm install && npm run build`
   - **Start Command:** `node server.js`
   - **Health Check Path:** `/health`
3. Set `SITE_URL` to your live Render URL (e.g. `https://shravora.onrender.com`) and optionally `GOOGLE_SITE_VERIFICATION`.
4. Note: Render free-tier disks are ephemeral across restarts; the app auto-seeds cleanly on boot. For persistent production orders/uploads, attach a Render Disk pointing `DB_PATH` to the mounted path.

---

## Security Note on SHA-1
`utils/hash.js` uses **SHA-1** (`crypto.createHash('sha1')`) with timing-safe comparison strictly to satisfy the explicit project requirement (*"SHA1 (project requirement only)"*). **Do not use SHA-1 for password hashing in real-world production apps** — switch to Argon2id, bcrypt, or scrypt before serving real customer accounts.
#   S h r a v o r a  
 