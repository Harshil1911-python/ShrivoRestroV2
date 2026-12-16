/**
 * Shrivo — local-first IndexedDB layer
 * Currency: AED | Sharp corners | Console-managed users
 */
const SV_DB_NAME = "shrivo_pos";
const SV_DB_VERSION = 1;
const SV_CURRENCY = "AED";
const SV_CURRENCY_SYMBOL = "AED";

const SV_DEFAULT_USERS = [
  {
    email: "console@shrivo.com",
    name: "Console",
    password: "Shrivo@1234",
    role: "console",
    active: 1,
    created_at: new Date().toISOString(),
  },
];

const SV_STORES = [
  "users",
  "products",
  "clients",
  "invoices",
  "payments",
  "settings",
  "tax_slabs",
  "held_bills",
  "inventory_movements",
];

function svOpenDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(SV_DB_NAME, SV_DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      const ensure = (name, keyPath, autoInc) => {
        if (!db.objectStoreNames.contains(name)) {
          db.createObjectStore(name, {
            keyPath: keyPath || "id",
            autoIncrement: !!autoInc,
          });
        }
      };
      if (!db.objectStoreNames.contains("users")) {
        const s = db.createObjectStore("users", { keyPath: "email" });
        s.createIndex("role", "role", { unique: false });
      }
      ensure("products", "id", true);
      ensure("clients", "id", true);
      ensure("invoices", "id", true);
      ensure("payments", "id", true);
      ensure("settings", "key", false);
      ensure("tax_slabs", "id", true);
      ensure("held_bills", "id", true);
      ensure("inventory_movements", "id", true);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function svTx(store, mode, fn) {
  const db = await svOpenDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, mode);
    const os = tx.objectStore(store);
    const result = fn(os);
    tx.oncomplete = () => resolve(result);
    tx.onerror = () => reject(tx.error);
  });
}

async function svGetAll(store) {
  const db = await svOpenDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, "readonly");
    const req = tx.objectStore(store).getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
}

async function svGet(store, key) {
  const db = await svOpenDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, "readonly");
    const req = tx.objectStore(store).get(key);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error);
  });
}

async function svPut(store, value) {
  const db = await svOpenDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, "readwrite");
    const req = tx.objectStore(store).put(value);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function svAdd(store, value) {
  const db = await svOpenDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, "readwrite");
    const req = tx.objectStore(store).add(value);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function svDelete(store, key) {
  const db = await svOpenDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, "readwrite");
    const req = tx.objectStore(store).delete(key);
    req.onsuccess = () => resolve(true);
    req.onerror = () => reject(req.error);
  });
}

async function svGetSetting(key, fallback) {
  const row = await svGet("settings", key);
  return row ? row.value : fallback;
}

async function svSetSetting(key, value) {
  await svPut("settings", { key, value });
}

async function svSeedDefaults() {
  const users = await svGetAll("users");
  if (!users.length) {
    for (const u of SV_DEFAULT_USERS) {
      await svPut("users", { ...u });
    }
  }
  const slabs = await svGetAll("tax_slabs");
  if (!slabs.length) {
    await svAdd("tax_slabs", {
      name: "VAT 5%",
      percentage: 5,
      is_default: 1,
      created_at: new Date().toISOString(),
    });
    await svAdd("tax_slabs", {
      name: "Zero",
      percentage: 0,
      is_default: 0,
      created_at: new Date().toISOString(),
    });
  }
  const products = await svGetAll("products");
  if (!products.length) {
    const inDays = (n) => {
      const d = new Date();
      d.setDate(d.getDate() + n);
      return d.toISOString().slice(0, 10);
    };
    const demos = [
      { name: "Espresso", price: 12, stock: 100, unit: "pcs", tax_percent: 5, sku: "ESP-001", category: "Coffee" },
      { name: "Cappuccino", price: 18, stock: 80, unit: "pcs", tax_percent: 5, sku: "CAP-001", category: "Coffee" },
      { name: "Croissant", price: 9, stock: 8, unit: "pcs", tax_percent: 5, sku: "CRO-001", expiry_date: inDays(5), low_stock_limit: 10, category: "Bakery" },
      { name: "Mineral Water 500ml", price: 4, stock: 200, unit: "pcs", tax_percent: 5, sku: "WAT-001", category: "Beverages" },
      { name: "Sandwich Club", price: 28, stock: 6, unit: "pcs", tax_percent: 5, sku: "SAN-001", expiry_date: inDays(2), low_stock_limit: 10, category: "Food" },
      { name: "Fresh Milk 1L", price: 7, stock: 4, unit: "L", tax_percent: 5, sku: "MLK-001", expiry_date: inDays(3), low_stock_limit: 10, kind: "raw" },
      { name: "Flour 1kg", price: 5, stock: 12, unit: "kg", tax_percent: 0, sku: "FLR-001", kind: "raw", low_stock_limit: 15 },
      { name: "Espresso Beans 250g", price: 22, stock: 9, unit: "bag", tax_percent: 5, sku: "BEAN-001", kind: "raw", low_stock_limit: 10 },
    ];
    for (const p of demos) {
      await svAdd("products", {
        ...p,
        kind: p.kind || "finished",
        low_stock_limit: p.low_stock_limit != null ? p.low_stock_limit : 10,
        active: 1,
        created_at: new Date().toISOString(),
      });
    }
  }
  const cur = await svGetSetting("currency", null);
  if (!cur) await svSetSetting("currency", SV_CURRENCY);
}

/* ---------- Auth ---------- */
function svSaveSession(user) {
  const session = {
    email: user.email,
    name: user.name,
    role: user.role,
    at: Date.now(),
  };
  localStorage.setItem("sv_session", JSON.stringify(session));
  return session;
}

function svGetSession() {
  try {
    const raw = localStorage.getItem("sv_session");
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}

function svClearSession() {
  localStorage.removeItem("sv_session");
}

async function svLogin(email, password) {
  await svSeedDefaults();
  email = (email || "").trim().toLowerCase();
  const user = await svGet("users", email);
  if (!user || !user.active) {
    return { ok: false, error: "Invalid credentials." };
  }
  if (String(user.password) !== String(password)) {
    return { ok: false, error: "Invalid credentials." };
  }
  const session = svSaveSession(user);
  return { ok: true, user: session };
}

function svLogout() {
  svClearSession();
  return { ok: true };
}

function svRequireRole(...roles) {
  const s = svGetSession();
  if (!s) {
    window.location.replace("/login");
    return null;
  }
  if (roles.length && !roles.includes(s.role)) {
    window.location.replace(svRoleHome(s.role));
    return null;
  }
  return s;
}

function svRoleHome(role) {
  if (role === "console") return "/console";
  if (role === "accountant") return "/accountant";
  return "/billing";
}

/* ---------- Users (console only) ---------- */
async function svListUsers() {
  return (await svGetAll("users")).sort((a, b) =>
    String(a.email).localeCompare(String(b.email))
  );
}

async function svCreateUser({ email, name, password, role }) {
  email = (email || "").trim().toLowerCase();
  name = (name || "").trim();
  role = (role || "billing").toLowerCase();
  if (!email || !password) return { ok: false, error: "Email and password required." };
  if (!["billing", "accountant", "console"].includes(role)) {
    return { ok: false, error: "Role must be billing, accountant, or console." };
  }
  const existing = await svGet("users", email);
  if (existing) return { ok: false, error: "User already exists." };
  await svPut("users", {
    email,
    name: name || email.split("@")[0],
    password: String(password),
    role,
    active: 1,
    created_at: new Date().toISOString(),
  });
  return { ok: true };
}

async function svUpdateUser(email, patch) {
  email = (email || "").trim().toLowerCase();
  const user = await svGet("users", email);
  if (!user) return { ok: false, error: "Not found." };
  if (patch.name != null) user.name = String(patch.name).trim();
  if (patch.password != null && String(patch.password).length) {
    user.password = String(patch.password);
  }
  if (patch.role != null) user.role = String(patch.role).toLowerCase();
  if (patch.active != null) user.active = patch.active ? 1 : 0;
  await svPut("users", user);
  return { ok: true };
}

async function svDeleteUser(email) {
  email = (email || "").trim().toLowerCase();
  if (email === "console@shrivo.com") {
    return { ok: false, error: "Cannot delete the primary console account." };
  }
  await svDelete("users", email);
  return { ok: true };
}

/* ---------- Products ---------- */
async function svListProducts() {
  return (await svGetAll("products")).filter((p) => p.active !== 0);
}

async function svSaveProduct(body) {
  const row = {
    name: (body.name || "").trim(),
    price: Number(body.price) || 0,
    stock: Number(body.stock) || 0,
    unit: body.unit || "pcs",
    tax_percent: Number(body.tax_percent) || 0,
    sku: (body.sku || "").trim(),
    category: (body.category || body.group || "General").trim() || "General",
    low_stock_limit: Number(body.low_stock_limit) || 10,
    kind: body.kind === "raw" ? "raw" : "finished",
    expiry_date: body.expiry_date || null,
    active: 1,
    created_at: body.created_at || new Date().toISOString(),
  };
  if (body.id) {
    row.id = body.id;
    await svPut("products", row);
    return { ok: true, id: body.id };
  }
  const id = await svAdd("products", row);
  return { ok: true, id };
}

/* ---------- Invoices / POS ---------- */
function svCalcTotals(items, discount) {
  let subtotal = 0;
  let tax = 0;
  for (const it of items) {
    const line = (Number(it.qty) || 0) * (Number(it.price) || 0);
    const t = line * ((Number(it.tax_percent) || 0) / 100);
    subtotal += line;
    tax += t;
  }
  discount = Math.max(0, Number(discount) || 0);
  const total = Math.max(0, subtotal + tax - discount);
  return {
    subtotal: round2(subtotal),
    tax_amount: round2(tax),
    discount: round2(discount),
    total: round2(total),
  };
}

function round2(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
}

function svFormatMoney(n) {
  const v = round2(n);
  return (
    SV_CURRENCY_SYMBOL +
    " " +
    v.toLocaleString("en-AE", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
  );
}

async function svCreateInvoice(body) {
  const items = body.items || [];
  if (!items.length) return { ok: false, error: "Cart is empty." };
  const totals = svCalcTotals(items, body.discount);
  const invoice_number =
    body.invoice_number || "INV-" + Date.now().toString(36).toUpperCase();
  const status = body.status || "paid";
  const amount_paid =
    status === "paid" ? totals.total : Number(body.amount_paid) || 0;

  // stock check + adjust
  for (const it of items) {
    if (!it.product_id) continue;
    const p = await svGet("products", it.product_id);
    if (!p) continue;
    const need = Number(it.qty) || 0;
    if ((Number(p.stock) || 0) < need) {
      return {
        ok: false,
        error: `Insufficient stock for ${p.name} (have ${p.stock}).`,
      };
    }
  }

  const id = await svAdd("invoices", {
    invoice_number,
    client_id: body.client_id || null,
    client_name: (body.client_name || "").trim() || "Walk-in",
    table_no: (body.table_no || "").trim(),
    items: items.map((it) => ({
      product_id: it.product_id || null,
      name: it.name || "",
      qty: Number(it.qty) || 1,
      price: Number(it.price) || 0,
      tax_percent: Number(it.tax_percent) || 0,
      unit: it.unit || "pcs",
    })),
    subtotal: totals.subtotal,
    discount: totals.discount,
    tax_amount: totals.tax_amount,
    total: totals.total,
    amount_paid,
    status,
    payment_method: body.payment_method || "cash",
    notes: body.notes || "",
    currency: SV_CURRENCY,
    created_at: new Date().toISOString(),
    created_by: (svGetSession() || {}).email || "",
  });

  for (const it of items) {
    if (!it.product_id) continue;
    const p = await svGet("products", it.product_id);
    if (!p) continue;
    const delta = -(Number(it.qty) || 0);
    p.stock = (Number(p.stock) || 0) + delta;
    await svPut("products", p);
    await svAdd("inventory_movements", {
      product_id: p.id,
      delta,
      reason: "sale",
      ref_type: "invoice",
      ref_id: id,
      created_at: new Date().toISOString(),
    });
  }

  if (amount_paid > 0) {
    await svAdd("payments", {
      invoice_id: id,
      amount: amount_paid,
      method: body.payment_method || "cash",
      created_at: new Date().toISOString(),
    });
  }

  return {
    ok: true,
    id,
    invoice_number,
    total: totals.total,
  };
}

async function svListInvoices(limit) {
  const list = (await svGetAll("invoices")).sort(
    (a, b) => (b.id || 0) - (a.id || 0)
  );
  return limit ? list.slice(0, limit) : list;
}

/* ---------- Money helpers ---------- */
window.SV_CURRENCY = SV_CURRENCY;
window.svFormatMoney = svFormatMoney;
window.svCalcTotals = svCalcTotals;
window.svSeedDefaults = svSeedDefaults;
window.svLogin = svLogin;
window.svLogout = svLogout;
window.svGetSession = svGetSession;
window.svRequireRole = svRequireRole;
window.svRoleHome = svRoleHome;
window.svListUsers = svListUsers;
window.svCreateUser = svCreateUser;
window.svUpdateUser = svUpdateUser;
window.svDeleteUser = svDeleteUser;
window.svListProducts = svListProducts;
window.svSaveProduct = svSaveProduct;
window.svCreateInvoice = svCreateInvoice;
window.svListInvoices = svListInvoices;
window.svGetAll = svGetAll;
window.svGet = svGet;
window.svPut = svPut;
window.svAdd = svAdd;
window.svDelete = svDelete;


/* ---------- Floor / table layout (console-managed) ---------- */
const SV_LAYOUT_KEY = "sv_table_layout";
const SV_OPEN_TABLES_KEY = "sv_open_tables";

function svDefaultTableLayout() {
  const levels = [
    { id: "lvl-1", name: "Ground Floor" },
    { id: "lvl-2", name: "First Floor" },
  ];
  const areas = [
    { id: "area-main", name: "Main Dining", levelId: "lvl-1" },
    { id: "area-patio", name: "Patio", levelId: "lvl-1" },
    { id: "area-up", name: "Upper Hall", levelId: "lvl-2" },
  ];
  const tables = [];
  for (let i = 1; i <= 12; i++) {
    const col = (i - 1) % 4;
    const row = Math.floor((i - 1) / 4);
    tables.push({
      id: "t-" + i,
      name: "Table " + i,
      levelId: "lvl-1",
      areaId: i <= 8 ? "area-main" : "area-patio",
      x: 40 + col * 160,
      y: 40 + row * 150,
      w: 140,
      h: 128,
      seats: 4,
      active: 1,
    });
  }
  for (let i = 13; i <= 16; i++) {
    const col = (i - 13) % 4;
    tables.push({
      id: "t-" + i,
      name: "Table " + i,
      levelId: "lvl-2",
      areaId: "area-up",
      x: 40 + col * 160,
      y: 40,
      w: 140,
      h: 128,
      seats: 4,
      active: 1,
    });
  }
  return { levels, areas, tables, version: 1 };
}

function svGetTableLayout() {
  try {
    const raw = localStorage.getItem(SV_LAYOUT_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.tables) && parsed.tables.length) return parsed;
    }
  } catch (e) {}
  const def = svDefaultTableLayout();
  localStorage.setItem(SV_LAYOUT_KEY, JSON.stringify(def));
  return def;
}

function svSaveTableLayout(layout) {
  localStorage.setItem(SV_LAYOUT_KEY, JSON.stringify(layout));
  return layout;
}

function svGetOpenTables() {
  try {
    return JSON.parse(localStorage.getItem(SV_OPEN_TABLES_KEY) || "{}") || {};
  } catch (e) {
    return {};
  }
}

function svSaveOpenTables(map) {
  localStorage.setItem(SV_OPEN_TABLES_KEY, JSON.stringify(map || {}));
}

window.svGetTableLayout = svGetTableLayout;
window.svSaveTableLayout = svSaveTableLayout;
window.svGetOpenTables = svGetOpenTables;
window.svSaveOpenTables = svSaveOpenTables;
window.svDefaultTableLayout = svDefaultTableLayout;


/* ---------- Clients ---------- */
async function svListClients() {
  return await svGetAll("clients");
}
async function svSaveClient(body) {
  const row = {
    name: (body.name || "").trim(),
    phone: (body.phone || "").trim(),
    email: (body.email || "").trim(),
    notes: (body.notes || "").trim(),
    created_at: body.created_at || new Date().toISOString(),
  };
  if (!row.name) return { ok: false, error: "Name required" };
  if (body.id) {
    row.id = body.id;
    await svPut("clients", row);
    return { ok: true, id: body.id };
  }
  const id = await svAdd("clients", row);
  return { ok: true, id };
}
window.svListClients = svListClients;
window.svSaveClient = svSaveClient;

