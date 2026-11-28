document.addEventListener("DOMContentLoaded", () => {
  // Secret URL hash redirect for owner convenience (not visible anywhere in UI)
  if (window.location.hash === "#admin") {
    window.location.href = "admin.html";
    return;
  }

  let state = {
    selectedCategory: "ALL",
    searchQuery: "",
    maxPrice: 100000,
    inStockOnly: false,
    gstOnly: false,
    sortBy: "featured",
    couponApplied: false
  };

  const yearEl = document.getElementById("currentYear");
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  function formatINR(num) {
    return "₹" + Number(num || 0).toLocaleString("en-IN");
  }

  function escapeAttr(str) {
    return String(str || "")
      .replace(/&/g, "&")
      .replace(/"/g, "")
      .replace(/</g, "<")
      .replace(/>/g, ">");
  }

  function showToast(msg) {
    const container = document.getElementById("toastContainer");
    if (!container) return;
    const el = document.createElement("div");
    el.className = "toast-msg";
    el.textContent = msg;
    container.appendChild(el);
    setTimeout(() => el.remove(), 3000);
  }

  function openModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.add("open");
  }

  function closeModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.remove("open");
  }

  document.querySelectorAll("[data-close]").forEach(btn => {
    btn.addEventListener("click", () => closeModal(btn.getAttribute("data-close")));
  });

  document.querySelectorAll(".modal-backdrop, .drawer-backdrop").forEach(backdrop => {
    backdrop.addEventListener("click", e => {
      if (e.target === backdrop) {
        backdrop.classList.remove("open");
      }
    });
  });

  // Hydrate raw { productId, qty } items into full order item objects
  function hydrateOrderItems(rawItems) {
    const products = MishkovaStore.getProducts();
    return (rawItems || [])
      .map(item => {
        const prod = products.find(p => p.id === item.productId);
        if (!prod) return null;
        const qty = Math.max(1, Number(item.qty) || 1);
        return {
          productId: prod.id,
          name: prod.name,
          sku: prod.sku,
          price: Number(prod.price) || 0,
          gst: Number(prod.gst) || 18,
          qty
        };
      })
      .filter(Boolean);
  }

  // Build WhatsApp Order URL using Admin-Configurable Number & Message Template
  function buildWhatsAppUrl(order) {
    const settings = MishkovaStore.getSettings();
    const phone = (settings.whatsappNumber || "918588822504").replace(/\D/g, "");
    const itemsText = (order.items || [])
      .map(i => `• ${i.name} (x${i.qty}) - ${formatINR(i.price * i.qty)}`)
      .join("\n");

    const rawTpl = settings.whatsappTemplate ||
      "Hello MISHKOVA VENTURES, I would like to confirm my order:\n\n*Order ID:* {orderId}\n*Customer:* {customerName}\n*Phone:* {phone}\n*Items:*\n{items}\n\n*Total Payable:* {total}\n*Delivery Address:* {address}";

    const message = rawTpl
      .replace(/\{orderId\}/g, order.id)
      .replace(/\{customerName\}/g, order.customerName)
      .replace(/\{phone\}/g, order.phone)
      .replace(/\{customerEmail\}/g, order.customerEmail || "-")
      .replace(/\{gstin\}/g, order.gstin || "N/A")
      .replace(/\{paymentMethod\}/g, order.paymentMethod || "Order via WhatsApp")
      .replace(/\{items\}/g, itemsText)
      .replace(/\{total\}/g, formatINR(order.total))
      .replace(/\{address\}/g, order.address || "-");

    return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
  }

  // Build WhatsApp Cancellation Request URL
  function buildCancelWhatsAppUrl(order, reason = "") {
    const settings = MishkovaStore.getSettings();
    const phone = (settings.whatsappNumber || "918588822504").replace(/\D/g, "");
    const msg =
      `Hello MISHKOVA VENTURES, I would like to cancel my order:\n\n` +
      `*Order ID:* ${order.id}\n` +
      `*Customer:* ${order.customerName}\n` +
      `*Phone:* ${order.phone}\n` +
      `*Total:* ${formatINR(order.total)}\n` +
      `*Reason:* ${reason || "Customer requested cancellation"}`;
    return `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`;
  }

  // Generate dynamic UPI payment link with exact order amount
  function buildUpiPaymentUrl(order, upiId) {
    const cleanUpi = String(upiId || "").trim();
    if (!cleanUpi) return "";
    const params = new URLSearchParams({
      pa: cleanUpi,
      pn: "Mishkova Ventures",
      am: Number(order.total || 0).toFixed(2),
      cu: "INR",
      tn: "Mishkova Order " + order.id
    });
    return "upi://pay?" + params.toString();
  }

  // Render Categories Across Header, Hero Sidebar, Filters & Footer
  function renderCategories() {
    const categories = MishkovaStore.getCategories();
    const searchSelect = document.getElementById("searchCategorySelect");
    const topPills = document.getElementById("topCategoryPills");
    const heroSidebar = document.getElementById("heroCategorySidebar");
    const filterList = document.getElementById("sidebarCategoryFilters");
    const footerList = document.getElementById("footerCategoriesList");

    if (searchSelect) {
      searchSelect.innerHTML = `<option value="ALL">All Categories</option>` +
        categories.map(c => `<option value="${escapeAttr(c.name)}">${c.name}</option>`).join("");
      searchSelect.value = categories.some(c => c.name === state.selectedCategory)
        ? state.selectedCategory
        : "ALL";
    }

    if (topPills) {
      topPills.innerHTML = `<button type="button" class="cat-pill ${state.selectedCategory === "ALL" ? "active" : ""}" data-cat="ALL">All Products</button>` +
        categories.map(c => `<button type="button" class="cat-pill ${state.selectedCategory === c.name ? "active" : ""}" data-cat="${escapeAttr(c.name)}">${c.name}</button>`).join("");
    }

    if (heroSidebar) {
      heroSidebar.innerHTML = categories.map(c => `
        <button type="button" class="hero-cat-item" data-cat="${escapeAttr(c.name)}">
          <span><i class="${escapeAttr(c.icon || "fa-solid fa-box")}"></i>  ${c.name}</span>
          <i class="fa-solid fa-chevron-right"></i>
        </button>
      `).join("");
    }

    if (filterList) {
      filterList.innerHTML = `
        <label class="checkbox-row">
          <input type="radio" name="catFilter" value="ALL" ${state.selectedCategory === "ALL" ? "checked" : ""} /> All Categories
        </label>
      ` + categories.map(c => `
        <label class="checkbox-row">
          <input type="radio" name="catFilter" value="${escapeAttr(c.name)}" ${state.selectedCategory === c.name ? "checked" : ""} /> ${c.name}
        </label>
      `).join("");
    }

    if (footerList) {
      footerList.innerHTML = categories.slice(0, 6).map(c => `
        <li><a href="#catalogSection" data-cat="${escapeAttr(c.name)}">${c.name}</a></li>
      `).join("");
    }

    document.querySelectorAll("[data-cat]").forEach(el => {
      el.addEventListener("click", e => {
        if (el.tagName === "A") e.preventDefault();
        state.selectedCategory = el.getAttribute("data-cat");
        renderCategories();
        renderProducts();
        const catSec = document.getElementById("catalogSection");
        if (catSec) catSec.scrollIntoView({ behavior: "smooth" });
      });
    });

    if (filterList) {
      filterList.querySelectorAll("input[name='catFilter']").forEach(radio => {
        radio.addEventListener("change", () => {
          state.selectedCategory = radio.value;
          renderCategories();
          renderProducts();
        });
      });
    }
  }

  // Render Filtered & Sorted Product Cards
  function renderProducts() {
    let products = MishkovaStore.getProducts();
    const wishlist = MishkovaStore.getWishlist();

    if (state.selectedCategory !== "ALL") {
      products = products.filter(p => p.category === state.selectedCategory);
    }
    if (state.searchQuery.trim()) {
      const q = state.searchQuery.toLowerCase();
      products = products.filter(p =>
        p.name.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    }
    products = products.filter(p => p.price <= state.maxPrice);
    if (state.inStockOnly) {
      products = products.filter(p => p.stock > 0);
    }
    if (state.gstOnly) {
      products = products.filter(p => Number(p.gst) > 0);
    }

    if (state.sortBy === "price-asc") products.sort((a, b) => a.price - b.price);
    if (state.sortBy === "price-desc") products.sort((a, b) => b.price - a.price);
    if (state.sortBy === "discount") {
      products.sort((a, b) => ((b.mrp - b.price) / (b.mrp || 1)) - ((a.mrp - a.price) / (a.mrp || 1)));
    }
    if (state.sortBy === "newest") products.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

    document.getElementById("activeCategoryHeading").textContent =
      state.selectedCategory === "ALL" ? "All Industrial & Commercial Products" : state.selectedCategory;
    document.getElementById("productCountText").textContent = products.length;

    const grid = document.getElementById("productGrid");
    if (!products.length) {
      grid.innerHTML = `<div class="admin-card" style="grid-column:1/-1;text-align:center;">
        <h3>No matching products found</h3>
        <p>Try clearing your search or price filter to browse all Mishkova Ventures products.</p>
      </div>`;
      return;
    }

    grid.innerHTML = products.map(p => {
      const discount = p.mrp > p.price ? Math.round(((p.mrp - p.price) / p.mrp) * 100) : 0;
      const isSaved = wishlist.includes(p.id);
      return `
        <article class="product-card">
          ${discount > 0 ? `<span class="discount-badge">${discount}% OFF</span>` : ""}
          <button type="button" class="wishlist-card-btn ${isSaved ? "active" : ""}" data-wish="${escapeAttr(p.id)}" title="Save to Wishlist">
            <i class="fa-${isSaved ? "solid" : "regular"} fa-heart"></i>
          </button>
          <div class="product-img-box" data-view="${escapeAttr(p.id)}">
            <img src="${escapeAttr(p.image || "assets/logo.png")}" alt="${escapeAttr(p.name)}" />
          </div>
          <div class="product-body">
            <div class="product-brand-cat">${p.brand} • ${p.category}</div>
            <h3 class="product-title" data-view="${escapeAttr(p.id)}">${p.name}</h3>
            <div class="product-price-row">
              <span class="price-selling">${formatINR(p.price)}</span>
              ${p.mrp > p.price ? `<span class="price-mrp">${formatINR(p.mrp)}</span>` : ""}
            </div>
            <div class="gst-note">
              ${p.stock > 0 ? `<i class="fa-solid fa-check-circle"></i> In Stock (${p.stock} units) • Incl. ${p.gst}% GST` : `<span style="color:#dc2626;">Out of Stock</span>`}
            </div>
            <div class="card-actions" style="grid-template-columns:1fr 1fr;">
              <button type="button" class="btn-outline" data-addcart="${escapeAttr(p.id)}" ${p.stock <= 0 ? "disabled" : ""}>
                <i class="fa-solid fa-cart-plus"></i> Add to Cart
              </button>
              <button type="button" class="btn-primary" data-buynow="${escapeAttr(p.id)}" ${p.stock <= 0 ? "disabled" : ""}>
                <i class="fa-solid fa-bolt"></i> Buy Now
              </button>
            </div>
          </div>
        </article>
      `;
    }).join("");

    grid.querySelectorAll("[data-view]").forEach(el => {
      el.addEventListener("click", () => openProductDetail(el.getAttribute("data-view")));
    });

    grid.querySelectorAll("[data-addcart]").forEach(btn => {
      btn.addEventListener("click", () => addToCart(btn.getAttribute("data-addcart"), 1));
    });

    grid.querySelectorAll("[data-buynow]").forEach(btn => {
      btn.addEventListener("click", () => {
        openCheckoutWithItems([{ productId: btn.getAttribute("data-buynow"), qty: 1 }], null, false);
      });
    });

    grid.querySelectorAll("[data-wish]").forEach(btn => {
      btn.addEventListener("click", () => toggleWishlist(btn.getAttribute("data-wish")));
    });
  }

  // Product Specifications Modal
  function openProductDetail(productId) {
    const p = MishkovaStore.getProducts().find(item => item.id === productId);
    if (!p) return;

    const settings = MishkovaStore.getSettings();
    const specsRows = Object.entries(p.specs || {}).map(([k, v]) => `
      <tr><td>${k}</td><td>${v}</td></tr>
    `).join("");

    const featuresHtml = (p.features || []).map(f => `<li>${f}</li>`).join("");

    document.getElementById("productDetailBody").innerHTML = `
      <div class="detail-grid">
        <div class="detail-img-wrap">
          <img src="${escapeAttr(p.image || "assets/logo.png")}" alt="${escapeAttr(p.name)}" style="max-height:320px;" />
        </div>
        <div>
          <span class="product-brand-cat">${p.brand} | SKU: ${p.sku} | ${p.category}</span>
          <h2 style="margin:6px 0 10px;">${p.name}</h2>
          <div class="product-price-row">
            <span class="price-selling" style="font-size:1.5rem;">${formatINR(p.price)}</span>
            ${p.mrp > p.price ? `<span class="price-mrp">${formatINR(p.mrp)}</span>` : ""}
          </div>
          <p class="gst-note">Inclusive of ${p.gst}% GST (Input Tax Credit Invoice Available)</p>
          <p style="font-size:0.9rem;color:#334155;margin-bottom:10px;">${p.description}</p>
          <strong>Key Highlights:</strong>
          <ul class="detail-features-list">${featuresHtml}</ul>

          <div style="display:flex;align-items:center;gap:10px;margin:12px 0;">
            <label for="modalQtyInput" style="font-size:0.85rem;font-weight:600;">Quantity:</label>
            <input type="number" id="modalQtyInput" value="1" min="1" max="${Math.max(1, p.stock)}" style="width:74px;padding:6px 8px;border:1px solid #cbd5e1;border-radius:6px;" ${p.stock <= 0 ? "disabled" : ""} />
          </div>

          <div style="display:flex;flex-wrap:wrap;gap:10px;margin-top:14px;">
            <button type="button" class="btn-primary" id="modalBuyNowBtn" ${p.stock <= 0 ? "disabled" : ""}>
              <i class="fa-solid fa-bolt"></i> Buy Now
            </button>
            <button type="button" class="btn-secondary" id="modalAddCartBtn" ${p.stock <= 0 ? "disabled" : ""}>
              <i class="fa-solid fa-cart-shopping"></i> Add to Cart
            </button>
            ${settings.paymentGatewayUrl ? `
              <a href="${escapeAttr(settings.paymentGatewayUrl)}" target="_blank" rel="noopener noreferrer" class="btn-outline">
                <i class="fa-solid fa-credit-card"></i> Pay via Gateway
              </a>
            ` : ""}
            <button type="button" class="btn-outline" id="modalWishBtn">
              <i class="fa-regular fa-heart"></i> Wishlist
            </button>
          </div>
        </div>
      </div>
      ${specsRows ? `<h4 style="margin-top:20px;">Technical Specifications</h4><table class="spec-table">${specsRows}</table>` : ""}
    `;

    document.getElementById("modalBuyNowBtn").addEventListener("click", () => {
      const qty = Math.min(p.stock, Math.max(1, Number(document.getElementById("modalQtyInput").value) || 1));
      closeModal("productDetailModal");
      openCheckoutWithItems([{ productId: p.id, qty }], null, false);
    });

    document.getElementById("modalAddCartBtn").addEventListener("click", () => {
      const qty = Math.min(p.stock, Math.max(1, Number(document.getElementById("modalQtyInput").value) || 1));
      addToCart(p.id, qty);
      closeModal("productDetailModal");
    });

    document.getElementById("modalWishBtn").addEventListener("click", () => {
      toggleWishlist(p.id);
    });

    openModal("productDetailModal");
  }

  // Cart & Wishlist Logic
  function addToCart(productId, qty) {
    const product = MishkovaStore.getProducts().find(p => p.id === productId);
    if (!product || product.stock <= 0) return;
    const cart = MishkovaStore.getCart();
    const existing = cart.find(c => c.productId === productId);
    if (existing) {
      existing.qty = Math.min(product.stock, existing.qty + qty);
    } else {
      cart.push({ productId, qty: Math.min(product.stock, Math.max(1, qty)) });
    }
    MishkovaStore.saveCart(cart);
    updateCartUI();
    showToast(`Added "${product.name}" to cart`);
  }

  function toggleWishlist(productId) {
    let list = MishkovaStore.getWishlist();
    if (list.includes(productId)) {
      list = list.filter(id => id !== productId);
      showToast("Removed from wishlist");
    } else {
      list.push(productId);
      showToast("Saved to wishlist");
    }
    MishkovaStore.saveWishlist(list);
    updateWishlistUI();
    renderProducts();
  }

  function updateWishlistUI() {
    const list = MishkovaStore.getWishlist();
    const products = MishkovaStore.getProducts();
    document.getElementById("wishlistCountBadge").textContent = list.length;

    const container = document.getElementById("wishlistItemsContainer");
    if (!list.length) {
      container.innerHTML = `<p style="text-align:center;color:#64748b;margin-top:30px;">Your wishlist is empty.</p>`;
      return;
    }

    container.innerHTML = list.map(id => {
      const p = products.find(item => item.id === id);
      if (!p) return "";
      return `
        <div class="cart-item-row">
          <img src="${escapeAttr(p.image || "assets/logo.png")}" alt="${escapeAttr(p.name)}" />
          <div style="flex:1;">
            <strong style="font-size:0.86rem;">${p.name}</strong>
            <div style="font-weight:700;color:#0f2942;">${formatINR(p.price)}</div>
            <div style="display:flex;gap:8px;margin-top:6px;">
              <button type="button" class="btn-primary" style="padding:5px 10px;font-size:0.78rem;" data-move="${escapeAttr(p.id)}">Move to Cart</button>
              <button type="button" class="link-btn" data-remwish="${escapeAttr(p.id)}">Remove</button>
            </div>
          </div>
        </div>
      `;
    }).join("");

    container.querySelectorAll("[data-move]").forEach(btn => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-move");
        addToCart(id, 1);
        toggleWishlist(id);
      });
    });

    container.querySelectorAll("[data-remwish]").forEach(btn => {
      btn.addEventListener("click", () => toggleWishlist(btn.getAttribute("data-remwish")));
    });
  }

  function updateCartUI() {
    const cart = MishkovaStore.getCart();
    const products = MishkovaStore.getProducts();
    const totalCount = cart.reduce((sum, i) => sum + i.qty, 0);
    document.getElementById("cartCountBadge").textContent = totalCount;

    let subtotal = 0;
    let totalGst = 0;

    const container = document.getElementById("cartItemsContainer");
    if (!cart.length) {
      container.innerHTML = `<p style="text-align:center;color:#64748b;margin-top:30px;">Your cart is empty. Start adding industrial supplies!</p>`;
    } else {
      container.innerHTML = cart.map(item => {
        const p = products.find(prod => prod.id === item.productId);
        if (!p) return "";
        const lineTotal = p.price * item.qty;
        subtotal += lineTotal;
        totalGst += Math.round(lineTotal - (lineTotal / (1 + (p.gst || 18) / 100)));
        return `
          <div class="cart-item-row">
            <img src="${escapeAttr(p.image || "assets/logo.png")}" alt="${escapeAttr(p.name)}" />
            <div style="flex:1;">
              <div style="font-size:0.86rem;font-weight:600;">${p.name}</div>
              <div style="font-size:0.84rem;font-weight:700;color:#0f2942;">${formatINR(lineTotal)}</div>
              <div class="qty-stepper">
                <button type="button" data-dec="${escapeAttr(p.id)}">-</button>
                <span>${item.qty}</span>
                <button type="button" data-inc="${escapeAttr(p.id)}">+</button>
              </div>
            </div>
            <button type="button" class="link-btn" data-delcart="${escapeAttr(p.id)}"><i class="fa-solid fa-trash"></i></button>
          </div>
        `;
      }).join("");
    }

    const discount = state.couponApplied ? Math.round(subtotal * 0.1) : 0;
    const grandTotal = Math.max(0, subtotal - discount);

    document.getElementById("headerCartTotal").textContent = formatINR(grandTotal);
    document.getElementById("cartSubtotal").textContent = formatINR(subtotal);
    document.getElementById("cartGst").textContent = formatINR(totalGst);
    document.getElementById("cartGrandTotal").textContent = formatINR(grandTotal);

    const discountRow = document.getElementById("discountRow");
    if (discount > 0) {
      discountRow.classList.remove("hidden");
      document.getElementById("cartDiscount").textContent = "-" + formatINR(discount);
    } else {
      discountRow.classList.add("hidden");
    }

    container.querySelectorAll("[data-inc]").forEach(btn => {
      btn.addEventListener("click", () => addToCart(btn.getAttribute("data-inc"), 1));
    });

    container.querySelectorAll("[data-dec]").forEach(btn => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-dec");
        let c = MishkovaStore.getCart();
        const found = c.find(i => i.productId === id);
        if (found) {
          found.qty -= 1;
          if (found.qty <= 0) c = c.filter(i => i.productId !== id);
          MishkovaStore.saveCart(c);
          updateCartUI();
        }
      });
    });

    container.querySelectorAll("[data-delcart]").forEach(btn => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-delcart");
        MishkovaStore.saveCart(MishkovaStore.getCart().filter(i => i.productId !== id));
        updateCartUI();
      });
    });
  }

  // Customer Sign Up, Login & Full Profile Management
  function updateHeaderUser() {
    const user = MishkovaStore.getCurrentUser();
    if (user) {
      document.getElementById("headerUserGreeting").textContent = `Hi, ${user.name.split(" ")[0]}`;
      document.getElementById("headerUserLabel").textContent = "My Profile & Orders";
    } else {
      document.getElementById("headerUserGreeting").textContent = "Hello, Sign In";
      document.getElementById("headerUserLabel").textContent = "Account & Orders";
    }
  }

  function renderAccountModal() {
    const user = MishkovaStore.getCurrentUser();
    const body = document.getElementById("accountModalBody");

    if (!user) {
      body.innerHTML = `
        <div style="text-align:center;margin-bottom:14px;">
          <img src="assets/logo.png" alt="Mishkova Ventures" style="height:48px;margin:0 auto 6px;" />
          <h3>MISHKOVA VENTURES Customer Account</h3>
        </div>
        <div class="auth-tabs">
          <button type="button" class="auth-tab-btn active" id="showLoginTabBtn">Customer Sign In</button>
          <button type="button" class="auth-tab-btn" id="showSignupTabBtn">Create New Account</button>
        </div>
        <form id="customerLoginForm" class="stacked-form">
          <label>Email Address *</label>
          <input type="email" id="loginEmail" required placeholder="you@company.com" />
          <label>Password *</label>
          <input type="password" id="loginPassword" required placeholder="Enter password" />
          <button type="submit" class="btn-primary">Sign In to My Account</button>
        </form>
        <form id="customerSignupForm" class="stacked-form hidden">
          <label>Full Name *</label>
          <input type="text" id="regName" required placeholder="Rahul Sharma" />
          <label>Email Address *</label>
          <input type="email" id="regEmail" required placeholder="rahul@company.com" />
          <label>Mobile Number *</label>
          <input type="tel" id="regPhone" required placeholder="+91 98765 43210" />
          <label>Company Name (Optional for B2B)</label>
          <input type="text" id="regCompany" placeholder="Sharma Engineering Works" />
          <label>GSTIN (Optional for GST Input Credit)</label>
          <input type="text" id="regGstin" placeholder="07AABCU9603R1ZM" />
          <label>Default Shipping Address *</label>
          <textarea id="regAddress" rows="2" required placeholder="Plot 42, Okhla Industrial Area Phase II, New Delhi"></textarea>
          <label>Create Password *</label>
          <input type="password" id="regPassword" minlength="6" required placeholder="Minimum 6 characters" />
          <button type="submit" class="btn-primary">Create Profile & Sign In</button>
        </form>
      `;

      document.getElementById("showLoginTabBtn").addEventListener("click", () => {
        document.getElementById("showLoginTabBtn").classList.add("active");
        document.getElementById("showSignupTabBtn").classList.remove("active");
        document.getElementById("customerLoginForm").classList.remove("hidden");
        document.getElementById("customerSignupForm").classList.add("hidden");
      });

      document.getElementById("showSignupTabBtn").addEventListener("click", () => {
        document.getElementById("showSignupTabBtn").classList.add("active");
        document.getElementById("showLoginTabBtn").classList.remove("active");
        document.getElementById("customerSignupForm").classList.remove("hidden");
        document.getElementById("customerLoginForm").classList.add("hidden");
      });

      document.getElementById("customerLoginForm").addEventListener("submit", e => {
        e.preventDefault();
        const email = document.getElementById("loginEmail").value.trim().toLowerCase();
        const pwd = document.getElementById("loginPassword").value;
        const found = MishkovaStore.getUsers().find(u => u.email.toLowerCase() === email && u.password === pwd);
        if (!found) {
          showToast("Invalid email or password");
          return;
        }
        MishkovaStore.setCurrentUser(found);
        updateHeaderUser();
        renderAccountModal();
        showToast(`Welcome back, ${found.name}!`);
      });

      document.getElementById("customerSignupForm").addEventListener("submit", e => {
        e.preventDefault();
        const users = MishkovaStore.getUsers();
        const email = document.getElementById("regEmail").value.trim().toLowerCase();
        if (users.some(u => u.email.toLowerCase() === email)) {
          showToast("An account with this email already exists.");
          return;
        }
        const newUser = {
          id: "usr-" + Date.now(),
          name: document.getElementById("regName").value.trim(),
          email,
          phone: document.getElementById("regPhone").value.trim(),
          company: document.getElementById("regCompany").value.trim(),
          gstin: document.getElementById("regGstin").value.trim(),
          address: document.getElementById("regAddress").value.trim(),
          password: document.getElementById("regPassword").value
        };
        users.push(newUser);
        MishkovaStore.saveUsers(users);
        MishkovaStore.setCurrentUser(newUser);
        updateHeaderUser();
        renderAccountModal();
        showToast("Profile created and saved!");
      });
      return;
    }

    const myOrders = MishkovaStore.getOrders().filter(o => o.customerEmail.toLowerCase() === user.email.toLowerCase());
    body.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;flex-wrap:wrap;gap:10px;">
        <div>
          <h3>${user.name}</h3>
          <small style="color:#64748b;">${user.email} • ${user.phone}</small>
        </div>
        <button type="button" class="btn-outline" id="customerLogoutBtn">Sign Out</button>
      </div>

      <div class="admin-two-col">
        <form id="updateProfileForm" class="stacked-form">
          <h4>Saved Profile & Billing Details</h4>
          <label>Full Name</label>
          <input type="text" id="profName" value="${escapeAttr(user.name)}" required />
          <label>Mobile Number</label>
          <input type="tel" id="profPhone" value="${escapeAttr(user.phone)}" required />
          <label>Company Name</label>
          <input type="text" id="profCompany" value="${escapeAttr(user.company || "")}" />
          <label>GSTIN</label>
          <input type="text" id="profGstin" value="${escapeAttr(user.gstin || "")}" />
          <label>Saved Delivery Address</label>
          <textarea id="profAddress" rows="3" required>${user.address || ""}</textarea>
          <button type="submit" class="btn-primary">Save Profile Changes</button>
        </form>

        <div>
          <h4>My Order History (${myOrders.length})</h4>
          ${myOrders.length ? myOrders.map(o => {
            const canInstantCancel = o.status === "Confirmed" || o.status === "Packed";
            const statusColor = o.status === "Cancelled" ? "#dc2626" : "#15803d";
            return `
              <div style="border:1px solid #dce2ea;border-radius:6px;padding:10px;margin-top:10px;font-size:0.84rem;">
                <div style="display:flex;justify-content:space-between;align-items:center;">
                  <strong>${o.id}</strong>
                  <span style="color:${statusColor};font-weight:700;">${o.status}</span>
                </div>
                <div>Date: ${o.date} • Total: <strong>${formatINR(o.total)}</strong></div>
                ${o.cancelReason ? `<div style="color:#dc2626;margin-top:4px;">Cancellation Reason: ${escapeAttr(o.cancelReason)}</div>` : ""}
                <div style="display:flex;flex-wrap:wrap;gap:10px;margin-top:8px;align-items:center;">
                  <a href="${escapeAttr(buildWhatsAppUrl(o))}" target="_blank" rel="noopener noreferrer" class="link-btn">
                    <i class="fa-brands fa-whatsapp"></i> Send Order on WhatsApp
                  </a>
                  ${canInstantCancel ? `
                    <button type="button" class="link-btn" style="color:#dc2626;" data-opencancelbox="${escapeAttr(o.id)}">
                      <i class="fa-solid fa-ban"></i> Cancel Order
                    </button>
                  ` : (o.status !== "Cancelled" ? `
                    <a href="${escapeAttr(buildCancelWhatsAppUrl(o))}" target="_blank" rel="noopener noreferrer" class="link-btn" style="color:#dc2626;">
                      <i class="fa-brands fa-whatsapp"></i> Request Cancellation
                    </a>
                  ` : "")}
                </div>
                <div class="hidden" id="cancelBox-${escapeAttr(o.id)}" style="margin-top:10px;padding:8px;background:#fef2f2;border:1px solid #fecaca;border-radius:6px;">
                  <label style="display:block;font-size:0.78rem;font-weight:600;color:#991b1b;margin-bottom:4px;">
                    Reason for cancelling ${escapeAttr(o.id)} (optional):
                  </label>
                  <input type="text" id="cancelReasonInput-${escapeAttr(o.id)}" placeholder="e.g., Ordered by mistake, change of plan" style="width:100%;padding:6px 8px;border:1px solid #fca5a5;border-radius:4px;font-size:0.82rem;margin-bottom:8px;" />
                  <div style="display:flex;gap:8px;">
                    <button type="button" class="btn-primary" style="background:#dc2626;border-color:#dc2626;padding:5px 10px;font-size:0.78rem;" data-confirmcancel="${escapeAttr(o.id)}">
                      Confirm Cancellation
                    </button>
                    <button type="button" class="btn-outline" style="padding:5px 10px;font-size:0.78rem;" data-abortcancel="${escapeAttr(o.id)}">
                      Keep Order
                    </button>
                  </div>
                </div>
              </div>
            `;
          }).join("") : `<p style="color:#64748b;margin-top:10px;">No orders placed yet.</p>`}
        </div>
      </div>
    `;

    document.querySelectorAll("[data-opencancelbox]").forEach(btn => {
      btn.addEventListener("click", () => {
        const orderId = btn.getAttribute("data-opencancelbox");
        const box = document.getElementById("cancelBox-" + orderId);
        if (box) box.classList.remove("hidden");
      });
    });

    document.querySelectorAll("[data-abortcancel]").forEach(btn => {
      btn.addEventListener("click", () => {
        const orderId = btn.getAttribute("data-abortcancel");
        const box = document.getElementById("cancelBox-" + orderId);
        if (box) box.classList.add("hidden");
      });
    });

    document.querySelectorAll("[data-confirmcancel]").forEach(btn => {
      btn.addEventListener("click", () => {
        const orderId = btn.getAttribute("data-confirmcancel");
        const reasonInput = document.getElementById("cancelReasonInput-" + orderId);
        const reasonText = reasonInput ? reasonInput.value.trim() : "";
        MishkovaStore.updateOrder(
          orderId,
          {
            status: "Cancelled",
            cancelReason: reasonText || "Cancelled by customer"
          },
          true
        );
        renderProducts();
        renderAccountModal();
        showToast(`Order ${orderId} has been cancelled`);
      });
    });

    document.getElementById("customerLogoutBtn").addEventListener("click", () => {
      MishkovaStore.setCurrentUser(null);
      updateHeaderUser();
      renderAccountModal();
      showToast("Signed out");
    });

    document.getElementById("updateProfileForm").addEventListener("submit", e => {
      e.preventDefault();
      const users = MishkovaStore.getUsers();
      const idx = users.findIndex(u => u.id === user.id);
      const updated = {
        ...user,
        name: document.getElementById("profName").value.trim(),
        phone: document.getElementById("profPhone").value.trim(),
        company: document.getElementById("profCompany").value.trim(),
        gstin: document.getElementById("profGstin").value.trim(),
        address: document.getElementById("profAddress").value.trim()
      };
      if (idx !== -1) {
        users[idx] = updated;
        MishkovaStore.saveUsers(users);
      }
      MishkovaStore.setCurrentUser(updated);
      updateHeaderUser();
      showToast("Profile & address updated!");
    });
  }

  // Unified Checkout Modal (Supports Cart Checkout, Single-Product Buy Now, UPI, Payment Gateway & WhatsApp Redirect)
  function openCheckoutWithItems(rawItemsList, customTotal = null, clearCartOnSuccess = false) {
    const validItems = hydrateOrderItems(rawItemsList);

    if (!validItems.length) {
      showToast("No available items to order");
      return;
    }

    const subtotal = validItems.reduce((sum, i) => sum + i.price * i.qty, 0);
    const total = customTotal !== null ? Number(customTotal) : subtotal;
    const user = MishkovaStore.getCurrentUser();
    const settings = MishkovaStore.getSettings();

    const itemsPreviewHtml = validItems
      .map(i => `
        <div style="display:flex;justify-content:space-between;font-size:0.83rem;padding:4px 0;border-bottom:1px solid #f1f5f9;">
          <span>${i.name} × ${i.qty}</span>
          <strong>${formatINR(i.price * i.qty)}</strong>
        </div>
      `)
      .join("");

    document.getElementById("checkoutModalBody").innerHTML = `
      <h3>Complete Your Order — MISHKOVA VENTURES</h3>
      <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:6px;padding:10px 12px;margin:10px 0 14px;">
        ${itemsPreviewHtml}
        <div style="display:flex;justify-content:space-between;margin-top:8px;font-size:0.95rem;">
          <span>Total Payable (Incl. GST)</span>
          <strong style="color:#0f2942;">${formatINR(total)}</strong>
        </div>
      </div>
      <form id="placeOrderForm" class="stacked-form">
        <label>Full Name *</label>
        <input type="text" id="chkName" value="${escapeAttr(user ? user.name : "")}" required />
        <label>Email Address *</label>
        <input type="email" id="chkEmail" value="${escapeAttr(user ? user.email : "")}" required />
        <label>Phone / WhatsApp Number *</label>
        <input type="tel" id="chkPhone" value="${escapeAttr(user ? user.phone : "")}" required />
        <label>GSTIN (Optional)</label>
        <input type="text" id="chkGstin" value="${escapeAttr(user ? (user.gstin || "") : "")}" />
        <label>Delivery Address *</label>
        <textarea id="chkAddress" rows="2" required>${user ? (user.address || "") : ""}</textarea>
        <label>Payment & Order Method</label>
        <select id="chkPayment">
          <option value="Order via WhatsApp">Order via WhatsApp (Auto-Generate Message)</option>
          ${settings.upiId ? `<option value="UPI Payment">Pay Online via UPI (${escapeAttr(settings.upiId)})</option>` : ""}
          ${settings.paymentGatewayUrl ? `<option value="Online Payment Gateway">Online Payment Gateway</option>` : ""}
          <option value="NEFT / RTGS B2B">NEFT / RTGS (B2B Bank Transfer)</option>
          <option value="Cash on Delivery">Cash on Delivery</option>
        </select>
        <button type="submit" class="btn-primary">
          <i class="fa-solid fa-check-circle"></i> Place Order (${formatINR(total)})
        </button>
      </form>
    `;

    document.getElementById("placeOrderForm").addEventListener("submit", e => {
      e.preventDefault();
      const paymentMethod = document.getElementById("chkPayment").value;
      const orderId = "MV-" + Math.floor(100000 + Math.random() * 900000);
      const orderObj = {
        id: orderId,
        customerName: document.getElementById("chkName").value.trim(),
        customerEmail: document.getElementById("chkEmail").value.trim(),
        phone: document.getElementById("chkPhone").value.trim(),
        gstin: document.getElementById("chkGstin").value.trim(),
        address: document.getElementById("chkAddress").value.trim(),
        paymentMethod,
        items: validItems,
        total,
        date: new Date().toLocaleDateString("en-IN"),
        status: "Confirmed"
      };

      MishkovaStore.addOrder(orderObj);
      if (clearCartOnSuccess) {
        MishkovaStore.saveCart([]);
        state.couponApplied = false;
        updateCartUI();
      }
      renderProducts();

      const currentSettings = MishkovaStore.getSettings();
      const waUrl = buildWhatsAppUrl(orderObj);
      const pgUrl = (currentSettings.paymentGatewayUrl || "").trim();
      const upiUrl = currentSettings.upiId ? buildUpiPaymentUrl(orderObj, currentSettings.upiId) : "";

      let primaryRedirectUrl = "";
      if (paymentMethod === "Order via WhatsApp") {
        primaryRedirectUrl = waUrl;
      } else if (paymentMethod === "UPI Payment" && upiUrl) {
        primaryRedirectUrl = upiUrl;
      } else if (paymentMethod === "Online Payment Gateway" && pgUrl) {
        primaryRedirectUrl = pgUrl;
      }

      document.getElementById("checkoutModalBody").innerHTML = `
        <div style="text-align:center;padding:10px 0;">
          <i class="fa-solid fa-circle-check" style="font-size:2.4rem;color:#15803d;"></i>
          <h3 style="margin-top:10px;">Order ${orderObj.id} Confirmed!</h3>
          <p style="font-size:0.88rem;color:#475569;margin:8px 0 14px;">
            Total Amount: <strong>${formatINR(orderObj.total)}</strong> • Mode: <strong>${paymentMethod}</strong>
          </p>
          ${currentSettings.upiId ? `
            <p style="font-size:0.83rem;background:#f8fafc;padding:8px;border-radius:6px;border:1px solid #e2e8f0;margin-bottom:14px;">
              UPI ID: <strong>${currentSettings.upiId}</strong>
            </p>
          ` : ""}
          <div style="display:flex;flex-direction:column;gap:10px;">
            ${upiUrl ? `
              <a href="${escapeAttr(upiUrl)}" class="btn-primary w-100">
                <i class="fa-solid fa-mobile-screen-button"></i> Pay ${formatINR(orderObj.total)} via UPI App
              </a>
            ` : ""}
            ${pgUrl ? `
              <a href="${escapeAttr(pgUrl)}" target="_blank" rel="noopener noreferrer" class="btn-secondary w-100">
                <i class="fa-solid fa-credit-card"></i> Open Payment Gateway
              </a>
            ` : ""}
            <a href="${escapeAttr(waUrl)}" target="_blank" rel="noopener noreferrer" class="btn-outline w-100">
              <i class="fa-brands fa-whatsapp"></i> Send Order Details on WhatsApp
            </a>
          </div>
        </div>
      `;

      if (primaryRedirectUrl) {
        window.open(primaryRedirectUrl, "_blank", "noopener,noreferrer");
      }
      showToast(`Order ${orderId} confirmed!`);
    });

    openModal("checkoutModal");
  }

  document.getElementById("proceedCheckoutBtn").addEventListener("click", () => {
    const cart = MishkovaStore.getCart();
    if (!cart.length) {
      showToast("Your cart is empty");
      return;
    }
    const hydrated = hydrateOrderItems(cart);
    if (!hydrated.length) {
      showToast("Items in cart are no longer available");
      return;
    }
    closeModal("cartDrawer");
    const subtotal = hydrated.reduce((sum, item) => sum + item.price * item.qty, 0);
    const total = state.couponApplied ? Math.round(subtotal * 0.9) : subtotal;
    openCheckoutWithItems(hydrated, total, true);
  });

  // Event Listeners
  document.getElementById("globalSearchBtn").addEventListener("click", () => {
    state.searchQuery = document.getElementById("globalSearchInput").value;
    state.selectedCategory = document.getElementById("searchCategorySelect").value;
    renderCategories();
    renderProducts();
  });

  document.getElementById("globalSearchInput").addEventListener("keyup", e => {
    if (e.key === "Enter") document.getElementById("globalSearchBtn").click();
  });

  document.getElementById("priceRangeSlider").addEventListener("input", e => {
    state.maxPrice = Number(e.target.value);
    document.getElementById("priceRangeValue").textContent = formatINR(state.maxPrice);
    renderProducts();
  });

  document.getElementById("inStockOnlyCheckbox").addEventListener("change", e => {
    state.inStockOnly = e.target.checked;
    renderProducts();
  });

  document.getElementById("gstEligibleCheckbox").addEventListener("change", e => {
    state.gstOnly = e.target.checked;
    renderProducts();
  });

  document.getElementById("sortSelect").addEventListener("change", e => {
    state.sortBy = e.target.value;
    renderProducts();
  });

  document.getElementById("resetFiltersBtn").addEventListener("click", () => {
    state = {
      selectedCategory: "ALL",
      searchQuery: "",
      maxPrice: 100000,
      inStockOnly: false,
      gstOnly: false,
      sortBy: "featured",
      couponApplied: state.couponApplied
    };
    document.getElementById("globalSearchInput").value = "";
    document.getElementById("priceRangeSlider").value = 100000;
    document.getElementById("priceRangeValue").textContent = "₹1,00,000";
    document.getElementById("inStockOnlyCheckbox").checked = false;
    document.getElementById("gstEligibleCheckbox").checked = false;
    renderCategories();
    renderProducts();
  });

  document.getElementById("applyCouponBtn").addEventListener("click", () => {
    const code = document.getElementById("couponInput").value.trim().toUpperCase();
    if (code === "MISHKOVA10") {
      state.couponApplied = true;
      updateCartUI();
      showToast("10% discount coupon applied!");
    } else {
      showToast("Invalid coupon. Try MISHKOVA10");
    }
  });

  document.getElementById("mobileCatToggle")?.addEventListener("click", () => {
    const catSec = document.getElementById("catalogSection");
    if (catSec) catSec.scrollIntoView({ behavior: "smooth" });
  });

  document.getElementById("openCartBtn").addEventListener("click", () => openModal("cartDrawer"));
  document.getElementById("openWishlistBtn").addEventListener("click", () => openModal("wishlistDrawer"));
  document.getElementById("openAccountBtn").addEventListener("click", () => {
    renderAccountModal();
    openModal("accountModal");
  });

  document.getElementById("footerAccountBtn").addEventListener("click", e => {
    e.preventDefault();
    renderAccountModal();
    openModal("accountModal");
  });

  document.getElementById("footerWishlistBtn").addEventListener("click", e => {
    e.preventDefault();
    openModal("wishlistDrawer");
  });

  document.getElementById("footerTrackOrderBtn").addEventListener("click", e => {
    e.preventDefault();
    renderAccountModal();
    openModal("accountModal");
  });

  const openBulkEnquiry = e => {
    if (e) e.preventDefault();
    const settings = MishkovaStore.getSettings();
    const phone = (settings.whatsappNumber || "918588822504").replace(/\D/g, "");
    const waBulkUrl = `https://wa.me/${phone}?text=${encodeURIComponent("Hello MISHKOVA VENTURES, I would like to request a bulk / corporate quote.")}`;
    window.open(waBulkUrl, "_blank", "noopener,noreferrer");
    showToast("Bulk Desk: +91 85888 22504 | mishkovaventures@gmail.com");
  };

  document.getElementById("bulkQuoteHeroBtn")?.addEventListener("click", openBulkEnquiry);
  document.getElementById("footerBulkBtn")?.addEventListener("click", openBulkEnquiry);

  // Initial Render
  renderCategories();
  renderProducts();
  updateCartUI();
  updateWishlistUI();
  updateHeaderUser();
});