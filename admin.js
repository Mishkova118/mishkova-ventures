document.addEventListener("DOMContentLoaded", () => {
  const loginGate = document.getElementById("adminLoginGate");
  const dashboardShell = document.getElementById("adminDashboardShell");

  function showToast(msg) {
    const container = document.getElementById("toastContainer");
    if (!container) return;
    const el = document.createElement("div");
    el.className = "toast-msg";
    el.textContent = msg;
    container.appendChild(el);
    setTimeout(() => el.remove(), 3000);
  }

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

  // Convert display date (e.g. "28/11/2026") to YYYY-MM-DD for <input type="date">
  function toDateInputValue(dateStr) {
    if (!dateStr) return new Date().toISOString().slice(0, 10);
    if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr;

    const parts = String(dateStr).split(/[/-]/);
    if (parts.length === 3) {
      let day, month, year;
      if (parts[0].length === 4) {
        [year, month, day] = parts;
      } else {
        [day, month, year] = parts;
      }
      const iso = `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      if (!Number.isNaN(new Date(iso).getTime())) return iso;
    }

    const parsed = new Date(dateStr);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toISOString().slice(0, 10);
    }
    return new Date().toISOString().slice(0, 10);
  }

  // Format YYYY-MM-DD back to Indian display date DD/MM/YYYY
  function formatDisplayDate(isoDateStr) {
    if (!isoDateStr) return new Date().toLocaleDateString("en-IN");
    const parts = String(isoDateStr).split("-");
    if (parts.length === 3) {
      const [y, m, d] = parts;
      const dt = new Date(`${y}-${m}-${d}T00:00:00`);
      if (!Number.isNaN(dt.getTime())) {
        return dt.toLocaleDateString("en-IN");
      }
    }
    return String(isoDateStr);
  }

  function unlockDashboard() {
    loginGate.classList.add("hidden");
    dashboardShell.classList.remove("hidden");
    refreshAllAdminViews();
  }

  if (MishkovaStore.isAdminAuthenticated()) {
    unlockDashboard();
  }

  // Admin Password Login
  document.getElementById("adminLoginForm").addEventListener("submit", e => {
    e.preventDefault();
    const entered = document.getElementById("adminPasswordInput").value;
    if (entered === MishkovaStore.getAdminPassword()) {
      MishkovaStore.setAdminAuthenticated(true);
      document.getElementById("adminLoginError").classList.add("hidden");
      unlockDashboard();
    } else {
      document.getElementById("adminLoginError").classList.remove("hidden");
    }
  });

  document.getElementById("toggleAdminPwdBtn").addEventListener("click", () => {
    const inp = document.getElementById("adminPasswordInput");
    inp.type = inp.type === "password" ? "text" : "password";
  });

  document.getElementById("adminLogoutBtn").addEventListener("click", () => {
    MishkovaStore.setAdminAuthenticated(false);
    dashboardShell.classList.add("hidden");
    loginGate.classList.remove("hidden");
    document.getElementById("adminPasswordInput").value = "";
  });

  // Navigation Tabs
  function switchTab(tabName) {
    document.querySelectorAll(".admin-nav-item").forEach(btn => {
      btn.classList.toggle("active", btn.getAttribute("data-tab") === tabName);
    });
    document.querySelectorAll(".admin-tab").forEach(sec => {
      sec.classList.toggle("active", sec.id === "tab-" + tabName);
    });
    const activeBtn = document.querySelector(`.admin-nav-item[data-tab="${tabName}"]`);
    if (activeBtn) document.getElementById("adminPageTitle").textContent = activeBtn.textContent.trim();
    document.getElementById("adminSidebar").classList.remove("open");
  }

  document.querySelectorAll(".admin-nav-item").forEach(btn => {
    btn.addEventListener("click", () => switchTab(btn.getAttribute("data-tab")));
  });

  document.getElementById("quickAddProductBtn").addEventListener("click", () => {
    resetProductForm();
    switchTab("addProduct");
  });

  document.getElementById("adminMobileNavBtn").addEventListener("click", () => {
    document.getElementById("adminSidebar").classList.toggle("open");
  });

  // Populate Category Dropdowns & Lists
  function renderAdminCategories() {
    const cats = MishkovaStore.getCategories();
    const select = document.getElementById("prodCategorySelect");
    const currentVal = select.value;
    select.innerHTML = cats.map(c => `<option value="${escapeAttr(c.name)}">${c.name}</option>`).join("");
    if (currentVal && cats.some(c => c.name === currentVal)) {
      select.value = currentVal;
    }

    const listEl = document.getElementById("adminCategoriesList");
    listEl.innerHTML = cats.map(c => `
      <div style="display:flex;justify-content:space-between;align-items:center;padding:10px 0;border-bottom:1px solid #dce2ea;">
        <span><i class="${escapeAttr(c.icon)}"></i>  <strong>${c.name}</strong></span>
        <button type="button" class="link-btn" data-delcat="${escapeAttr(c.id)}">Delete</button>
      </div>
    `).join("");

    listEl.querySelectorAll("[data-delcat]").forEach(btn => {
      btn.addEventListener("click", () => {
        MishkovaStore.deleteCategory(btn.getAttribute("data-delcat"));
        refreshAllAdminViews();
        showToast("Category removed");
      });
    });
  }

  // Inline Create Category Right Inside Add Product Form
  document.getElementById("inlineCreateCategoryBtn").addEventListener("click", () => {
    const input = document.getElementById("inlineNewCategoryInput");
    const created = MishkovaStore.addCategory(input.value);
    if (!created) {
      showToast("Enter a category name first");
      return;
    }
    input.value = "";
    refreshAllAdminViews();
    document.getElementById("prodCategorySelect").value = created.name;
    showToast(`Category "${created.name}" created & selected!`);
  });

  document.getElementById("createCategoryForm").addEventListener("submit", e => {
    e.preventDefault();
    const name = document.getElementById("newCategoryNameInput").value;
    const icon = document.getElementById("newCategoryIconInput").value || "fa-solid fa-box-open";
    const created = MishkovaStore.addCategory(name, icon);
    if (created) {
      document.getElementById("newCategoryNameInput").value = "";
      refreshAllAdminViews();
      showToast(`Category "${created.name}" added!`);
    }
  });

  // Dynamic Specification Rows Builder
  function addSpecRow(key = "", val = "") {
    const container = document.getElementById("specRowsContainer");
    const row = document.createElement("div");
    row.className = "spec-pair-row";
    row.innerHTML = `
      <input type="text" class="spec-key" placeholder="Spec Name (e.g., Power)" value="${escapeAttr(key)}" />
      <input type="text" class="spec-val" placeholder="Spec Value (e.g., 600W)" value="${escapeAttr(val)}" />
      <button type="button" class="btn-outline remove-spec-btn">×</button>
    `;
    row.querySelector(".remove-spec-btn").addEventListener("click", () => row.remove());
    container.appendChild(row);
  }

  document.getElementById("addSpecRowBtn").addEventListener("click", () => addSpecRow());

  // Local Computer Image Upload -> Base64 Data URL
  document.getElementById("prodImageFile").addEventListener("change", e => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      document.getElementById("prodImageUrl").value = ev.target.result;
      const prev = document.getElementById("prodImagePreview");
      prev.src = ev.target.result;
      prev.classList.remove("hidden");
    };
    reader.readAsDataURL(file);
  });

  document.getElementById("prodImageUrl").addEventListener("input", e => {
    const prev = document.getElementById("prodImagePreview");
    if (e.target.value.trim()) {
      prev.src = e.target.value.trim();
      prev.classList.remove("hidden");
    } else {
      prev.classList.add("hidden");
    }
  });

  function resetProductForm() {
    document.getElementById("productBuilderForm").reset();
    document.getElementById("editProductId").value = "";
    document.getElementById("productFormHeading").textContent = "Add New Product (No-Code Catalog Builder)";
    document.getElementById("saveProductBtnText").textContent = "Publish Product to Store";
    document.getElementById("cancelEditProductBtn").classList.add("hidden");
    document.getElementById("prodImagePreview").classList.add("hidden");
    document.getElementById("specRowsContainer").innerHTML = "";
    addSpecRow("Warranty", "1 Year Manufacturer Warranty");
    addSpecRow("Country of Origin", "India");
  }

  document.getElementById("cancelEditProductBtn").addEventListener("click", () => {
    resetProductForm();
    switchTab("products");
  });

  // Save / Publish Product
  document.getElementById("productBuilderForm").addEventListener("submit", e => {
    e.preventDefault();
    const specs = {};
    document.querySelectorAll(".spec-pair-row").forEach(row => {
      const k = row.querySelector(".spec-key").value.trim();
      const v = row.querySelector(".spec-val").value.trim();
      if (k && v) specs[k] = v;
    });

    const features = document.getElementById("prodFeatures").value
      .split("\n")
      .map(line => line.trim())
      .filter(Boolean);

    const productData = {
      id: document.getElementById("editProductId").value || null,
      name: document.getElementById("prodName").value.trim(),
      brand: document.getElementById("prodBrand").value.trim(),
      sku: document.getElementById("prodSku").value.trim(),
      category: document.getElementById("prodCategorySelect").value,
      price: Number(document.getElementById("prodPrice").value),
      mrp: Number(document.getElementById("prodMrp").value),
      stock: Number(document.getElementById("prodStock").value),
      gst: Number(document.getElementById("prodGst").value),
      image: document.getElementById("prodImageUrl").value.trim() || "assets/logo.png",
      description: document.getElementById("prodDescription").value.trim(),
      features,
      specs
    };

    MishkovaStore.upsertProduct(productData);
    showToast(productData.id ? "Product updated!" : "New product published live to store!");
    resetProductForm();
    refreshAllAdminViews();
    switchTab("products");
  });

  // Render Manage Products Table
  function renderAdminProducts(filterText = "") {
    let products = MishkovaStore.getProducts();
    if (filterText) {
      const q = filterText.toLowerCase();
      products = products.filter(p =>
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    }

    document.getElementById("adminProductsTableBody").innerHTML = products.map(p => `
      <tr>
        <td style="display:flex;align-items:center;gap:10px;">
          <img src="${escapeAttr(p.image || "assets/logo.png")}" alt="" style="width:42px;height:42px;object-fit:contain;border:1px solid #dce2ea;border-radius:4px;" />
          <strong>${p.name}</strong>
        </td>
        <td>${p.sku}</td>
        <td>${p.category}</td>
        <td><strong>${formatINR(p.price)}</strong> <small style="text-decoration:line-through;color:#64748b;">${formatINR(p.mrp)}</small></td>
        <td>${p.stock} units</td>
        <td>
          <button type="button" class="btn-outline" style="padding:4px 10px;" data-editprod="${escapeAttr(p.id)}">Edit</button>
          <button type="button" class="link-btn" style="color:#dc2626;margin-left:8px;" data-delprod="${escapeAttr(p.id)}">Delete</button>
        </td>
      </tr>
    `).join("");

    document.querySelectorAll("[data-editprod]").forEach(btn => {
      btn.addEventListener("click", () => {
        const p = MishkovaStore.getProducts().find(item => item.id === btn.getAttribute("data-editprod"));
        if (!p) return;
        document.getElementById("editProductId").value = p.id;
        document.getElementById("prodName").value = p.name;
        document.getElementById("prodBrand").value = p.brand;
        document.getElementById("prodSku").value = p.sku;
        document.getElementById("prodCategorySelect").value = p.category;
        document.getElementById("prodPrice").value = p.price;
        document.getElementById("prodMrp").value = p.mrp;
        document.getElementById("prodStock").value = p.stock;
        document.getElementById("prodGst").value = p.gst;
        document.getElementById("prodImageUrl").value = p.image;
        document.getElementById("prodDescription").value = p.description;
        document.getElementById("prodFeatures").value = (p.features || []).join("\n");

        const prev = document.getElementById("prodImagePreview");
        if (p.image) {
          prev.src = p.image;
          prev.classList.remove("hidden");
        } else {
          prev.classList.add("hidden");
        }

        const specBox = document.getElementById("specRowsContainer");
        specBox.innerHTML = "";
        Object.entries(p.specs || {}).forEach(([k, v]) => addSpecRow(k, v));

        document.getElementById("productFormHeading").textContent = "Edit Product";
        document.getElementById("saveProductBtnText").textContent = "Update Product";
        document.getElementById("cancelEditProductBtn").classList.remove("hidden");
        switchTab("addProduct");
      });
    });

    document.querySelectorAll("[data-delprod]").forEach(btn => {
      btn.addEventListener("click", () => {
        MishkovaStore.deleteProduct(btn.getAttribute("data-delprod"));
        refreshAllAdminViews();
        showToast("Product deleted");
      });
    });
  }

  document.getElementById("adminProductSearch").addEventListener("input", e => {
    renderAdminProducts(e.target.value);
  });

  // Render Orders & Customers
  function renderOrdersAndCustomers() {
    const orders = MishkovaStore.getOrders();
    const users = MishkovaStore.getUsers();
    const products = MishkovaStore.getProducts();

    const activeOrders = orders.filter(o => o.status !== "Cancelled");
    const totalRevenue = activeOrders.reduce((s, o) => s + (Number(o.total) || 0), 0);

    document.getElementById("adminKpiGrid").innerHTML = `
      <div class="kpi-card"><small>Active Revenue</small><h3>${formatINR(totalRevenue)}</h3></div>
      <div class="kpi-card"><small>Total Orders</small><h3>${orders.length}</h3></div>
      <div class="kpi-card"><small>Active Products</small><h3>${products.length}</h3></div>
      <div class="kpi-card"><small>Registered Customers</small><h3>${users.length}</h3></div>
    `;

    document.getElementById("recentOrdersWidget").innerHTML = orders.slice(0, 5).map(o => `
      <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid #dce2ea;font-size:0.86rem;">
        <span><strong>${o.id}</strong> • ${o.customerName} <small style="color:#64748b;">(${o.date || ""})</small></span>
        <span style="display:flex;align-items:center;gap:8px;">
          <small style="color:${o.status === "Cancelled" ? "#dc2626" : "#15803d"};font-weight:600;">${o.status}</small>
          <strong>${formatINR(o.total)}</strong>
        </span>
      </div>
    `).join("") || `<p style="color:#64748b;margin-top:8px;">No orders received yet.</p>`;

    const lowStock = products.filter(p => p.stock <= 15);
    document.getElementById("lowStockWidget").innerHTML = lowStock.map(p => `
      <div style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid #dce2ea;font-size:0.86rem;">
        <span>${p.name}</span>
        <strong style="color:#dc2626;">${p.stock} left</strong>
      </div>
    `).join("") || `<p style="color:#15803d;margin-top:8px;">All products are well-stocked.</p>`;

    const ordersTabCard = document.querySelector("#tab-orders .admin-card");
    if (ordersTabCard) {
      let headerBar = document.getElementById("adminOrdersToolbar");
      if (!headerBar) {
        const heading = ordersTabCard.querySelector("h3");
        headerBar = document.createElement("div");
        headerBar.id = "adminOrdersToolbar";
        headerBar.className = "card-header-flex";
        headerBar.style.marginBottom = "12px";
        if (heading) {
          heading.replaceWith(headerBar);
          headerBar.appendChild(heading);
        }
        const actionsWrap = document.createElement("div");
        actionsWrap.style.display = "flex";
        actionsWrap.style.gap = "8px";
        actionsWrap.style.flexWrap = "wrap";
        actionsWrap.innerHTML = `
          <button type="button" class="btn-danger-outline" style="padding:6px 12px;font-size:0.82rem;" id="clearAllOrdersBtn">
            <i class="fa-solid fa-trash"></i> Delete All Orders
          </button>
        `;
        headerBar.appendChild(actionsWrap);

        document.getElementById("clearAllOrdersBtn")?.addEventListener("click", () => {
          if (!MishkovaStore.getOrders().length) {
            showToast("No orders to delete");
            return;
          }
          if (confirm("Delete ALL customer orders permanently? This cannot be undone.")) {
            MishkovaStore.clearAllOrders();
            refreshAllAdminViews();
            showToast("All orders deleted");
          }
        });
      }
    }

    document.getElementById("adminOrdersTableBody").innerHTML = orders.map(o => `
      <tr>
        <td>
          <strong>${o.id}</strong><br>
          <small style="color:#64748b;">${o.paymentMethod || ""}</small>
          ${o.cancelReason ? `<br><small style="color:#dc2626;">Reason: ${escapeAttr(o.cancelReason)}</small>` : ""}
        </td>
        <td>${o.customerName}<br><small>${o.phone} ${o.gstin ? "| GST: " + o.gstin : ""}</small></td>
        <td>${(o.items || []).map(i => `${i.name || "Item"} (x${i.qty})`).join("<br>")}</td>
        <td><strong>${formatINR(o.total)}</strong></td>
        <td>
          <input
            type="date"
            data-orderdate="${escapeAttr(o.id)}"
            value="${escapeAttr(toDateInputValue(o.date))}"
            style="padding:4px 6px;border:1px solid #cbd5e1;border-radius:4px;font-size:0.82rem;"
          />
          <div><small style="color:#64748b;">${escapeAttr(o.date || "")}</small></div>
        </td>
        <td>
          <select data-orderstatus="${escapeAttr(o.id)}" style="padding:5px;border-radius:4px;">
            ${["Confirmed", "Packed", "Dispatched", "Delivered", "Cancelled"].map(st =>
              `<option value="${st}" ${o.status === st ? "selected" : ""}>${st}</option>`
            ).join("")}
          </select>
        </td>
        <td>
          <button
            type="button"
            class="link-btn"
            style="color:#dc2626;"
            data-delorder="${escapeAttr(o.id)}"
            title="Delete Order"
          >
            <i class="fa-solid fa-trash"></i> Delete
          </button>
        </td>
      </tr>
    `).join("") || `<tr><td colspan="7" style="text-align:center;">No orders placed yet.</td></tr>`;

    // Ensure table header has Actions column
    const ordersTheadRow = document.querySelector("#tab-orders .admin-table thead tr");
    if (ordersTheadRow && ordersTheadRow.children.length === 6) {
      const th = document.createElement("th");
      th.textContent = "Actions";
      ordersTheadRow.appendChild(th);
    }

    document.querySelectorAll("[data-orderdate]").forEach(inp => {
      inp.addEventListener("change", () => {
        const orderId = inp.getAttribute("data-orderdate");
        const formatted = formatDisplayDate(inp.value);
        MishkovaStore.updateOrder(orderId, { date: formatted, isoDate: inp.value }, false);
        refreshAllAdminViews();
        showToast(`Order ${orderId} date updated to ${formatted}`);
      });
    });

    document.querySelectorAll("[data-orderstatus]").forEach(sel => {
      sel.addEventListener("change", () => {
        const orderId = sel.getAttribute("data-orderstatus");
        const newStatus = sel.value;
        MishkovaStore.updateOrder(orderId, { status: newStatus }, true);
        refreshAllAdminViews();
        showToast(`Order ${orderId} status updated to ${newStatus}`);
      });
    });

    document.querySelectorAll("[data-delorder]").forEach(btn => {
      btn.addEventListener("click", () => {
        const orderId = btn.getAttribute("data-delorder");
        if (confirm(`Are you sure you want to delete order ${orderId}?`)) {
          MishkovaStore.deleteOrder(orderId, false);
          refreshAllAdminViews();
          showToast(`Order ${orderId} deleted`);
        }
      });
    });

    document.getElementById("adminUsersTableBody").innerHTML = users.map(u => {
      const count = orders.filter(o => o.customerEmail.toLowerCase() === u.email.toLowerCase()).length;
      return `
        <tr>
          <td><strong>${u.name}</strong></td>
          <td>${u.email}</td>
          <td>${u.phone}</td>
          <td>${u.company || "-"} ${u.gstin ? `(${u.gstin})` : ""}</td>
          <td>${count}</td>
        </tr>
      `;
    }).join("") || `<tr><td colspan="5" style="text-align:center;">No registered customers yet.</td></tr>`;
  }

  // Render WhatsApp & Payment Gateway Settings
  function renderSettingsForm() {
    const settings = MishkovaStore.getSettings();

    const waInput = document.getElementById("adminWhatsappNumber");
    const tplInput = document.getElementById("adminWhatsappTemplate");
    const pgInput = document.getElementById("adminPaymentGatewayUrl");
    const upiInput = document.getElementById("adminUpiId");

    if (waInput) waInput.value = settings.whatsappNumber || "";
    if (tplInput) tplInput.value = settings.whatsappTemplate || "";
    if (pgInput) pgInput.value = settings.paymentGatewayUrl || "";
    if (upiInput) upiInput.value = settings.upiId || "";
  }

  document.getElementById("whatsappSettingsForm")?.addEventListener("submit", e => {
    e.preventDefault();
    const rawNum = document.getElementById("adminWhatsappNumber").value.replace(/\D/g, "");
    if (rawNum.length < 10) {
      showToast("Enter a valid WhatsApp number with country code");
      return;
    }
    const template = document.getElementById("adminWhatsappTemplate").value.trim();
    MishkovaStore.saveSettings({ whatsappNumber: rawNum, whatsappTemplate: template });
    refreshAllAdminViews();
    showToast("WhatsApp order number & message template saved!");
  });

  document.getElementById("paymentGatewayForm")?.addEventListener("submit", e => {
    e.preventDefault();

    const url = document.getElementById("adminPaymentGatewayUrl").value.trim();
    const upiId = document.getElementById("adminUpiId").value.trim();

    if (upiId && !upiId.includes("@")) {
      showToast("Please enter a valid UPI ID");
      return;
    }

    if (!upiId && !url) {
      showToast("Please enter a UPI ID or payment gateway URL");
      return;
    }

    MishkovaStore.saveSettings({
      paymentGatewayUrl: url,
      upiId: upiId
    });

    refreshAllAdminViews();
    showToast("UPI and payment settings saved successfully!");
  });

  // Change Owner Password
  document.getElementById("changeAdminPasswordForm").addEventListener("submit", e => {
    e.preventDefault();
    const p1 = document.getElementById("newAdminPwdInput").value;
    const p2 = document.getElementById("confirmAdminPwdInput").value;
    if (p1 !== p2) {
      showToast("Passwords do not match");
      return;
    }
    MishkovaStore.setAdminPassword(p1);
    e.target.reset();
    showToast("Admin password updated successfully!");
  });

  document.getElementById("resetDemoDataBtn").addEventListener("click", () => {
    MishkovaStore.resetDemoData();
    refreshAllAdminViews();
    showToast("Default catalog & settings restored");
  });

  function refreshAllAdminViews() {
    renderAdminCategories();
    renderAdminProducts(document.getElementById("adminProductSearch")?.value || "");
    renderOrdersAndCustomers();
    renderSettingsForm();
  }

  window.refreshMishkovaAdmin = refreshAllAdminViews;
  resetProductForm();
});