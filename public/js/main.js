/* Shravora — Client-side interactivity (vanilla JS, zero frameworks) */
(function () {
  "use strict";

  const csrfToken = () => {
    const meta = document.querySelector('meta[name="csrf-token"]');
    return meta ? meta.getAttribute("content") : "";
  };

  // Mobile navigation drawer
  const mobileToggle = document.getElementById("mobile-menu-toggle");
  const mobileMenu = document.getElementById("mobile-menu");
  if (mobileToggle && mobileMenu) {
    mobileToggle.addEventListener("click", () => {
      const hidden = mobileMenu.classList.toggle("hidden");
      mobileToggle.setAttribute("aria-expanded", String(!hidden));
    });
  }

  // Auto-dismiss flash toast
  const flashBanner = document.getElementById("flash-banner");
  if (flashBanner) {
    const closeBtn = flashBanner.querySelector("[data-dismiss-flash]");
    if (closeBtn) closeBtn.addEventListener("click", () => flashBanner.remove());
    setTimeout(() => {
      if (flashBanner && flashBanner.parentNode) {
        flashBanner.style.transition = "opacity 300ms ease, transform 300ms ease";
        flashBanner.style.opacity = "0";
        flashBanner.style.transform = "translateY(-8px)";
        setTimeout(() => flashBanner.remove(), 320);
      }
    }, 5500);
  }

  // Cascading Brand -> Model selector (reusable on Home Phone Finder, Shop filters, Product page)
  function bindBrandModelPair(brandSelect, modelSelect, options = {}) {
    if (!brandSelect || !modelSelect) return;
    const { placeholder = "Select phone model", submitOnModel = false } = options;

    brandSelect.addEventListener("change", async () => {
      const val = brandSelect.value;
      const isSlug = brandSelect.dataset.valueType !== "id";
      modelSelect.innerHTML = `<option value="">Loading models…</option>`;
      modelSelect.disabled = true;

      if (!val) {
        modelSelect.innerHTML = `<option value="">${placeholder}</option>`;
        modelSelect.disabled = false;
        return;
      }

      try {
        const param = isSlug ? `brand=${encodeURIComponent(val)}` : `brand_id=${encodeURIComponent(val)}`;
        const res = await fetch(`/api/models?${param}`);
        const data = await res.json();
        const models = Array.isArray(data.models) ? data.models : [];

        modelSelect.innerHTML = `<option value="">${models.length ? placeholder : "No models found"}</option>`;
        models.forEach((m) => {
          const opt = document.createElement("option");
          opt.value = isSlug ? m.slug : String(m.id);
          opt.textContent = m.name;
          opt.dataset.cutout = m.camera_cutout_group || "";
          opt.dataset.brand = m.brand_name || "";
          modelSelect.appendChild(opt);
        });
        modelSelect.disabled = false;

        if (models.length && submitOnModel) {
          modelSelect.focus();
        }
      } catch (_err) {
        modelSelect.innerHTML = `<option value="">Could not load models</option>`;
        modelSelect.disabled = false;
      }
    });
  }

  document.querySelectorAll("[data-brand-select]").forEach((brandEl) => {
    const targetId = brandEl.getAttribute("data-brand-select");
    const modelEl = document.getElementById(targetId);
    const placeholder = brandEl.getAttribute("data-model-placeholder") || "Choose your model";
    bindBrandModelPair(brandEl, modelEl, { placeholder });
  });

  // Update dynamic cutout honesty message on Product page
  const productModelSelect = document.getElementById("product-model-select");
  const cutoutNote = document.getElementById("dynamic-cutout-note");
  if (productModelSelect && cutoutNote) {
    productModelSelect.addEventListener("change", () => {
      const opt = productModelSelect.options[productModelSelect.selectedIndex];
      if (!opt || !opt.value) return;
      const modelName = opt.textContent.trim();
      cutoutNote.textContent = `Selected fit: ${modelName}. Packed with the exact precision camera cutout engineered for ${modelName}. Studio photo is a representative finish preview.`;
    });
  }

  // AJAX wishlist toggle with graceful fallback
  document.querySelectorAll("form[data-wishlist-form]").forEach((form) => {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const btn = form.querySelector("button[type='submit']");
      const input = form.querySelector("input[name='product_id']");
      if (!input) return;

      try {
        const res = await fetch("/wishlist/toggle", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Accept": "application/json",
            "X-CSRF-Token": csrfToken()
          },
          body: JSON.stringify({ product_id: input.value })
        });
        if (res.status === 401) {
          window.location.href = "/login";
          return;
        }
        const data = await res.json();
        if (data.ok) {
          const icon = btn.querySelector("svg");
          if (icon) {
            icon.setAttribute("fill", data.saved ? "#FF6B5E" : "none");
            icon.setAttribute("stroke", data.saved ? "#FF6B5E" : "currentColor");
          }
          btn.setAttribute("aria-pressed", String(data.saved));
          btn.setAttribute("title", data.saved ? "Remove from wishlist" : "Save to wishlist");
          document.querySelectorAll("[data-wishlist-badge]").forEach((el) => {
            el.textContent = String(data.wishlistCount);
            el.classList.toggle("hidden", data.wishlistCount <= 0);
          });
        }
      } catch (_err) {
        form.submit();
      }
    });
  });

  // Cookie preference modal/banner re-open trigger from footer
  const cookieBanner = document.getElementById("cookie-banner");
  document.querySelectorAll("[data-open-cookies]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      if (cookieBanner) {
        cookieBanner.classList.remove("hidden");
        cookieBanner.scrollIntoView({ behavior: "smooth", block: "end" });
      } else {
        window.location.href = "/cookies";
      }
    });
  });

  // Cookie banner buttons via fetch so user stays smoothly on page
  document.querySelectorAll("form[data-cookie-form]").forEach((form) => {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const choice = form.querySelector("input[name='choice']")?.value || "rejected";
      try {
        const res = await fetch("/consent", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Accept": "application/json",
            "X-CSRF-Token": csrfToken()
          },
          body: JSON.stringify({ choice })
        });
        if (res.ok && cookieBanner) {
          cookieBanner.classList.add("hidden");
        }
      } catch (_err) {
        form.submit();
      }
    });
  });

  // Product detail thumbnail switcher
  document.querySelectorAll("[data-gallery-thumb]").forEach((thumb) => {
    thumb.addEventListener("click", () => {
      const target = thumb.getAttribute("data-gallery-thumb");
      document.querySelectorAll("[data-gallery-main]").forEach((panel) => {
        panel.classList.toggle("hidden", panel.getAttribute("data-gallery-main") !== target);
      });
      document.querySelectorAll("[data-gallery-thumb]").forEach((t) => {
        t.classList.toggle("border-plum", t === thumb);
        t.classList.toggle("border-plum/15", t !== thumb);
      });
    });
  });

  // Subtle confirm dialog on destructive forms
  document.querySelectorAll("form[data-confirm]").forEach((form) => {
    form.addEventListener("submit", (e) => {
      const msg = form.getAttribute("data-confirm");
      if (msg && !window.confirm(msg)) {
        e.preventDefault();
      }
    });
  });
})();
