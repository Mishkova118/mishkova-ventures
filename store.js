const MishkovaStore = (() => {
  const KEYS = {
    PRODUCTS: "mv_products_v1",
    CATEGORIES: "mv_categories_v1",
    USERS: "mv_users_v1",
    CURRENT_USER: "mv_current_user_v1",
    ORDERS: "mv_orders_v1",
    CART: "mv_cart_v1",
    WISHLIST: "mv_wishlist_v1",
    ADMIN_PWD: "mv_admin_pwd_v1",
    ADMIN_AUTH: "mv_admin_session_v1",
    SETTINGS: "mv_store_settings_v1"
  };

  const DEFAULT_SETTINGS = {
    whatsappNumber: "918588822504",
    paymentGatewayUrl: "",
    upiId: "",
    whatsappTemplate:
`Hello MISHKOVA VENTURES, I would like to confirm my order:

*Order ID:* {orderId}
*Customer:* {customerName}
*Phone:* {phone}
*Email:* {customerEmail}
*GSTIN:* {gstin}
*Payment Mode:* {paymentMethod}

*Items:*
{items}

*Total Payable:* {total}
*Delivery Address:* {address}`
  };

  const DEFAULT_CATEGORIES = [
    { id: "cat-1", name: "Corporate Stationery", icon: "fa-solid fa-pen-ruler" },
    { id: "cat-2", name: "Corporate Gifts & Merchandise", icon: "fa-solid fa-gift" },
    { id: "cat-3", name: "Office & Workplace Essentials", icon: "fa-solid fa-building" },
    { id: "cat-4", name: "Industrial & Business Requirements", icon: "fa-solid fa-helmet-safety" },
    { id: "cat-5", name: "Plastic Products & Packaging", icon: "fa-solid fa-box-open" },
    { id: "cat-6", name: "IT & Electronics", icon: "fa-solid fa-laptop" }
  ];

  const DEFAULT_PRODUCTS = [
    {
      id: "prod-101",
      name: "Heavy Duty Executive Desk & Stationery Kit (18-Pc)",
      brand: "Mishkova Pro",
      sku: "MV-STN-101",
      category: "Corporate Stationery",
      price: 1299,
      mrp: 1799,
      stock: 40,
      gst: 18,
      image: "assets/logo.png",
      description: "Complete corporate desk organizer set with metal roller pens, executive notebook, stapler, and desk mat.",
      features: [
        "18-piece curated corporate desk bundle",
        "A5 hardbound linen diary + 2 metallic pens",
        "Ideal for onboarding kits & executive desks",
        "GST tax invoice provided"
      ],
      specs: {
        "Pack Size": "18 Pieces",
        "Material": "PU Leather, Metal & Paper",
        "Warranty": "6 Months Replacement"
      },
      createdAt: 1730000001000
    },
    {
      id: "prod-102",
      name: "Insulated Steel Flask & Corporate Gift Hamper",
      brand: "Karamline",
      sku: "MV-GFT-102",
      category: "Corporate Gifts & Merchandise",
      price: 899,
      mrp: 1299,
      stock: 12,
      gst: 18,
      image: "assets/logo.png",
      description: "Double-wall vacuum insulated stainless steel bottle paired with a sleek gift box for client & employee gifting.",
      features: [
        "Keeps beverages hot or cold up to 18 hours",
        "Food-grade SS 304 rust-resistant body",
        "Ready-to-gift premium box packaging"
      ],
      specs: {
        "Capacity": "500 ml",
        "Material": "Stainless Steel 304",
        "Country of Origin": "India"
      },
      createdAt: 1730000002000
    },
    {
      id: "prod-103",
      name: "Industrial Safety Helmet & High-Vis Vest Combo",
      brand: "UdyogSafe",
      sku: "MV-IND-103",
      category: "Industrial & Business Requirements",
      price: 649,
      mrp: 950,
      stock: 55,
      gst: 18,
      image: "assets/logo.png",
      description: "Ratchet-adjustable ABS safety helmet with reflective safety jacket for site, warehouse, and plant operations.",
      features: [
        "High-impact ABS shell with 4-point suspension",
        "Breathable high-visibility reflective vest",
        "Suitable for construction & logistics teams"
      ],
      specs: {
        "Shell Material": "Industrial ABS",
        "Adjustment": "Ratchet Knob",
        "Warranty": "1 Year Manufacturer Warranty"
      },
      createdAt: 1730000003000
    },
    {
      id: "prod-104",
      name: "Heavy-Duty Corrugated Shipping Cartons (Pack of 25)",
      brand: "PackRight",
      sku: "MV-PKG-104",
      category: "Plastic Products & Packaging",
      price: 1450,
      mrp: 1900,
      stock: 10,
      gst: 18,
      image: "assets/logo.png",
      description: "5-ply high-burst corrugated boxes built for e-commerce dispatch, warehouse storage, and B2B shipping.",
      features: [
        "5-ply heavy-duty flute construction",
        "Flat-packed for easy warehouse storage",
        "Supports fragile & medium-heavy parcels"
      ],
      specs: {
        "Ply": "5-Ply Kraft",
        "Pack Quantity": "25 Boxes",
        "Country of Origin": "India"
      },
      createdAt: 1730000004000
    }
  ];

  function safeParse(raw, fallback) {
    if (!raw) return fallback;
    try {
      return JSON.parse(raw);
    } catch (_) {
      return fallback;
    }
  }

  function init() {
    if (!localStorage.getItem(KEYS.CATEGORIES)) {
      localStorage.setItem(KEYS.CATEGORIES, JSON.stringify(DEFAULT_CATEGORIES));
    }
    if (!localStorage.getItem(KEYS.PRODUCTS)) {
      localStorage.setItem(KEYS.PRODUCTS, JSON.stringify(DEFAULT_PRODUCTS));
    }
    if (!localStorage.getItem(KEYS.USERS)) {
      localStorage.setItem(KEYS.USERS, JSON.stringify([]));
    }
    if (!localStorage.getItem(KEYS.ORDERS)) {
      localStorage.setItem(KEYS.ORDERS, JSON.stringify([]));
    }
    if (!localStorage.getItem(KEYS.ADMIN_PWD)) {
      localStorage.setItem(KEYS.ADMIN_PWD, "Mishkova@2026");
    }
    if (!localStorage.getItem(KEYS.SETTINGS)) {
      localStorage.setItem(KEYS.SETTINGS, JSON.stringify(DEFAULT_SETTINGS));
    }
  }

  function getSettings() {
    const saved = safeParse(localStorage.getItem(KEYS.SETTINGS), {});
    return { ...DEFAULT_SETTINGS, ...(saved && typeof saved === "object" ? saved : {}) };
  }

  function saveSettings(partial) {
    const updated = { ...getSettings(), ...partial };
    localStorage.setItem(KEYS.SETTINGS, JSON.stringify(updated));
    return updated;
  }

  function getCategories() {
    const parsed = safeParse(localStorage.getItem(KEYS.CATEGORIES), []);
    return Array.isArray(parsed) ? parsed : [];
  }

  function addCategory(name, icon = "fa-solid fa-box-open") {
    const clean = name.trim();
    if (!clean) return null;
    const cats = getCategories();
    const existing = cats.find(c => c.name.toLowerCase() === clean.toLowerCase());
    if (existing) return existing;
    const newCat = { id: "cat-" + Date.now(), name: clean, icon };
    cats.push(newCat);
    localStorage.setItem(KEYS.CATEGORIES, JSON.stringify(cats));
    return newCat;
  }

  function deleteCategory(id) {
    const cats = getCategories().filter(c => c.id !== id);
    localStorage.setItem(KEYS.CATEGORIES, JSON.stringify(cats));
  }

  function getProducts() {
    const parsed = safeParse(localStorage.getItem(KEYS.PRODUCTS), []);
    return Array.isArray(parsed) ? parsed : [];
  }

  function saveProducts(list) {
    localStorage.setItem(KEYS.PRODUCTS, JSON.stringify(list));
  }

  function upsertProduct(productObj) {
    const list = getProducts();
    if (productObj.id) {
      const idx = list.findIndex(p => p.id === productObj.id);
      if (idx !== -1) {
        list[idx] = { ...list[idx], ...productObj };
      } else {
        list.unshift({ ...productObj, createdAt: Date.now() });
      }
    } else {
      list.unshift({
        ...productObj,
        id: "prod-" + Date.now(),
        createdAt: Date.now()
      });
    }
    saveProducts(list);
  }

  function deleteProduct(id) {
    saveProducts(getProducts().filter(p => p.id !== id));
  }

  function getCart() {
    const parsed = safeParse(localStorage.getItem(KEYS.CART), []);
    return Array.isArray(parsed) ? parsed : [];
  }

  function saveCart(cart) {
    localStorage.setItem(KEYS.CART, JSON.stringify(cart));
  }

  function getWishlist() {
    const parsed = safeParse(localStorage.getItem(KEYS.WISHLIST), []);
    return Array.isArray(parsed) ? parsed : [];
  }

  function saveWishlist(list) {
    localStorage.setItem(KEYS.WISHLIST, JSON.stringify(list));
  }

  function getUsers() {
    const parsed = safeParse(localStorage.getItem(KEYS.USERS), []);
    return Array.isArray(parsed) ? parsed : [];
  }

  function saveUsers(users) {
    localStorage.setItem(KEYS.USERS, JSON.stringify(users));
  }

  function getCurrentUser() {
    return safeParse(localStorage.getItem(KEYS.CURRENT_USER), null);
  }

  function setCurrentUser(user) {
    if (user) {
      localStorage.setItem(KEYS.CURRENT_USER, JSON.stringify(user));
    } else {
      localStorage.removeItem(KEYS.CURRENT_USER);
    }
  }

  function getOrders() {
    const parsed = safeParse(localStorage.getItem(KEYS.ORDERS), []);
    return Array.isArray(parsed) ? parsed : [];
  }

  function saveOrders(orders) {
    localStorage.setItem(KEYS.ORDERS, JSON.stringify(orders));
  }

  function restoreOrderStock(order) {
    const products = getProducts();
    let changed = false;
    (order.items || []).forEach(item => {
      const p = products.find(prod => prod.id === item.productId);
      if (p) {
        p.stock = Number(p.stock || 0) + Number(item.qty || 0);
        changed = true;
      }
    });
    if (changed) {
      saveProducts(products);
    }
  }

  function addOrder(order) {
    const orders = getOrders();
    orders.unshift(order);
    saveOrders(orders);

    const products = getProducts();
    (order.items || []).forEach(item => {
      const p = products.find(prod => prod.id === item.productId);
      if (p) {
        p.stock = Math.max(0, Number(p.stock || 0) - Number(item.qty || 0));
      }
    });
    saveProducts(products);
  }

  function updateOrderStatus(orderId, status) {
    return updateOrder(orderId, { status }, true);
  }

  function updateOrder(orderId, updates, restoreStock = false) {
    const orders = getOrders();
    const idx = orders.findIndex(o => o.id === orderId);
    if (idx === -1) return null;

    const current = orders[idx];
    const isTransitioningToCancelled =
      current.status !== "Cancelled" && updates && updates.status === "Cancelled";

    if (restoreStock && isTransitioningToCancelled) {
      restoreOrderStock(current);
    }

    orders[idx] = { ...current, ...updates };
    saveOrders(orders);
    return orders[idx];
  }

  function deleteOrder(orderId, restoreStock = false) {
    const orders = getOrders();
    const target = orders.find(o => o.id === orderId);
    if (!target) return;

    if (restoreStock && target.status !== "Cancelled") {
      restoreOrderStock(target);
    }

    saveOrders(orders.filter(o => o.id !== orderId));
  }

  function clearAllOrders() {
    saveOrders([]);
  }

  function getAdminPassword() {
    return localStorage.getItem(KEYS.ADMIN_PWD) || "Mishkova@2026";
  }

  function setAdminPassword(newPwd) {
    localStorage.setItem(KEYS.ADMIN_PWD, newPwd);
  }

  function isAdminAuthenticated() {
    return sessionStorage.getItem(KEYS.ADMIN_AUTH) === "true";
  }

  function setAdminAuthenticated(val) {
    if (val) {
      sessionStorage.setItem(KEYS.ADMIN_AUTH, "true");
    } else {
      sessionStorage.removeItem(KEYS.ADMIN_AUTH);
    }
  }

  function resetDemoData() {
    localStorage.setItem(KEYS.CATEGORIES, JSON.stringify(DEFAULT_CATEGORIES));
    localStorage.setItem(KEYS.PRODUCTS, JSON.stringify(DEFAULT_PRODUCTS));
    localStorage.setItem(KEYS.SETTINGS, JSON.stringify(DEFAULT_SETTINGS));
  }

  init();

  return {
    getSettings,
    saveSettings,
    getCategories,
    addCategory,
    deleteCategory,
    getProducts,
    upsertProduct,
    deleteProduct,
    getCart,
    saveCart,
    getWishlist,
    saveWishlist,
    getUsers,
    saveUsers,
    getCurrentUser,
    setCurrentUser,
    getOrders,
    saveOrders,
    addOrder,
    updateOrderStatus,
    updateOrder,
    deleteOrder,
    clearAllOrders,
    getAdminPassword,
    setAdminPassword,
    isAdminAuthenticated,
    setAdminAuthenticated,
    resetDemoData
  };
})();