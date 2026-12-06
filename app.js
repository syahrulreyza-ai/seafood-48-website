const DISCOUNT_RATE = 0.05;
const POINTS_PER_RUPIAH = 10_000;
const WHATSAPP_NUMBER = "6287774442526";
const STORAGE_KEYS = {
  authSession: "seafood48.authSession",
  cart: "seafood48.cart",
  points: "seafood48.points",
};
const supabaseConfig = window.SEAFOOD48_CONFIG || {};

const menu = [
  { id: "seafood-tumpah", name: "Seafood Tumpah", category: "Seafood", price: 125000, image: "foto%20menu/Seafood%20Tumpah.jpeg", description: "Hidangan laut pilihan dengan bumbu melimpah." },
  { id: "kepiting-pedas-manis", name: "Kepiting Pedas Manis", category: "Seafood", price: 95000, image: "foto%20menu/kepiting%20pedas%20manis.jpeg", description: "Kepiting dengan racikan pedas manis favorit." },
  { id: "udang-saus-padang", name: "Udang Saus Padang", category: "Seafood", price: 55000, image: "foto%20menu/Udang%20saus%20padang.jpeg", description: "Udang segar berselimut saus Padang." },
  { id: "kerang-hijau", name: "Kerang Hijau Saus Padang", category: "Seafood", price: 35000, image: "foto%20menu/Kerang%20Hijau%20Saus%20Padang.jpeg", description: "Kerang hijau gurih dengan saus kaya rasa." },
  { id: "cumi-goreng", name: "Cumi Goreng Tepung", category: "Seafood", price: 40000, image: "foto%20menu/Cumi%20Goreng%20Tepung.jpeg", description: "Cumi renyah, cocok untuk teman berbagi." },
  { id: "ikan-mujair", name: "Ikan Mujair Bakar", category: "Seafood", price: 45000, image: "foto%20menu/Ikan%20Mujair%20Bakar.jpeg", description: "Ikan bakar dengan aroma dan bumbu khas." },
  { id: "pecel-ayam", name: "Pecel Ayam + Nasi", category: "Lauk", price: 25000, image: "foto%20menu/Pecel%20Ayam%2B%20Nasi.jpeg", description: "Ayam goreng, sambal, lalapan, dan nasi." },
  { id: "pecel-lele", name: "Pecel Lele + Nasi", category: "Lauk", price: 22000, image: "foto%20menu/Pecel%20lele%2B%20Nasi.jpeg", description: "Lele goreng renyah dengan sambal pilihan." },
  { id: "ayam-mentega", name: "Ayam Saus Mentega", category: "Lauk", price: 35000, image: "foto%20menu/Ayam%20Saus%20Mentega.jpeg", description: "Ayam lembut dengan saus mentega gurih." },
  { id: "es-jeruk", name: "Es Jeruk", category: "Minuman", price: 12000, image: "foto%20menu/Es%20jeruk.jpeg", description: "Segarnya jeruk untuk teman makanmu." },
  { id: "es-teh", name: "Es Teh Manis", category: "Minuman", price: 7000, image: "foto%20menu/Es%20teh%20Manis.jpeg", description: "Es teh manis dingin yang menyegarkan." },
];

const hours = [
  ["Minggu", "16:30–02:30"],
  ["Senin", "17:30–02:30"],
  ["Selasa", "17:30–02:30"],
  ["Rabu", "17:30–02:30"],
  ["Kamis", "17:30–02:30"],
  ["Jumat", "17:30–02:30"],
  ["Sabtu", "17:30–02:30"],
];

const byId = (id) => document.getElementById(id);
const readStored = (key, fallback) => {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch (error) {
    console.error(`Tidak dapat membaca ${key} dari penyimpanan browser.`, error);
    return fallback;
  }
};
const saveStored = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    console.error(`Tidak dapat menyimpan ${key} di browser.`, error);
    showToast("Penyimpanan browser tidak tersedia. Perubahan mungkin tidak tersimpan.");
  }
};
const rupiah = (value) => new Intl.NumberFormat("id-ID", {
  style: "currency", currency: "IDR", maximumFractionDigits: 0,
}).format(value);

let authSession = readStored(STORAGE_KEYS.authSession, null);
let user = authSession && authSession.user ? authSession.user.email : null;
let cart = readStored(STORAGE_KEYS.cart, {});
const storedPoints = readStored(STORAGE_KEYS.points, {});
const pointsByUser = storedPoints && typeof storedPoints === "object" ? storedPoints : {};
let points = user ? pointsByUser[user] || 0 : 0;
let ratings = {};
let selectedCategory = "Semua";
let toastTimer;
let ratingMenuId = null;
let selectedRating = 0;
let ratingLoadVersion = 0;
let orderWhatsAppUrl = null;

function assertSupabaseConfigured() {
  if (!supabaseConfig.supabaseUrl || !supabaseConfig.supabaseAnonKey) {
    throw new Error("Login belum dikonfigurasi. Isi URL proyek dan anon key Supabase di config.js.");
  }
  if (location.protocol === "file:") {
    throw new Error("Magic link perlu alamat web. Jalankan situs melalui localhost atau hosting dan daftarkan URL-nya di Supabase.");
  }
}

async function supabaseRequest(path, options) {
  assertSupabaseConfigured();
  const requestOptions = options || {};
  const headers = {
    apikey: supabaseConfig.supabaseAnonKey,
    "Content-Type": "application/json",
    ...requestOptions.headers,
  };
  if (requestOptions.token) headers.Authorization = `Bearer ${requestOptions.token}`;
  const response = await fetch(`${supabaseConfig.supabaseUrl.replace(/\/$/, "")}${path}`, {
    method: requestOptions.method || "GET",
    headers,
    body: requestOptions.body ? JSON.stringify(requestOptions.body) : undefined,
  });
  const text = await response.text();
  let payload = {};
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch (error) {
      payload = { message: text };
    }
  }
  if (!response.ok) {
    throw new Error(payload.msg || payload.message || payload.error_description || `Permintaan Supabase gagal (${response.status}).`);
  }
  return payload;
}

function updateAuthSession(session) {
  authSession = session;
  user = session && session.user ? session.user.email : null;
  points = user ? pointsByUser[user] || 0 : 0;
  saveStored(STORAGE_KEYS.authSession, session);
  byId("loginButton").textContent = user ? "Keluar" : "Masuk";
  renderMenu();
  renderCart();
}

function setAuthStatus(message, isError) {
  const status = byId("authStatus");
  status.textContent = message;
  status.classList.toggle("error", Boolean(isError));
}

async function authenticateWithPassword(isSignUp) {
  const email = byId("emailInput").value.trim().toLowerCase();
  const password = byId("passwordInput").value;
  const submitButton = byId("loginSubmit");
  const signupButton = byId("signupButton");
  submitButton.disabled = true;
  signupButton.disabled = true;
  setAuthStatus(isSignUp ? "Membuat akun..." : "Memeriksa akun...", false);

  try {
    assertSupabaseConfigured();
    const response = await supabaseRequest(
      isSignUp ? "/auth/v1/signup" : "/auth/v1/token?grant_type=password",
      {
        method: "POST",
        body: { email, password },
      },
    );
    if (!response.access_token || !response.refresh_token) {
      throw new Error(isSignUp
        ? "Akun belum bisa langsung masuk. Pastikan konfirmasi email dimatikan di pengaturan Supabase."
        : "Login tidak menghasilkan sesi. Periksa email dan kata sandi.");
    }
    updateAuthSession({
      access_token: response.access_token,
      refresh_token: response.refresh_token,
      expires_at: Date.now() + (Number(response.expires_in) || 3600) * 1000,
      user: { email: response.user && response.user.email ? response.user.email : email },
    });
    closePanels();
    setAuthStatus("", false);
    showToast(isSignUp ? "Akun berhasil dibuat. Diskon 5% aktif!" : "Berhasil masuk. Diskon 5% aktif!");
  } catch (error) {
    setAuthStatus(`${isSignUp ? "Pendaftaran gagal" : "Login gagal"}: ${error.message}`, true);
  } finally {
    submitButton.disabled = false;
    signupButton.disabled = false;
  }
}

async function refreshAuthSession(session) {
  const refreshed = await supabaseRequest("/auth/v1/token?grant_type=refresh_token", {
    method: "POST",
    body: { refresh_token: session.refresh_token },
  });
  const profile = await supabaseRequest("/auth/v1/user", { token: refreshed.access_token });
  return {
    access_token: refreshed.access_token,
    refresh_token: refreshed.refresh_token,
    expires_at: Date.now() + (Number(refreshed.expires_in) || 3600) * 1000,
    user: { email: profile.email },
  };
}

async function initializeAuth() {
  const hash = new URLSearchParams(location.hash.replace(/^#/, ""));
  const authError = hash.get("error_description") || hash.get("error");
  if (authError) {
    setAuthStatus(`Login gagal: ${authError}`, true);
    history.replaceState(null, "", `${location.pathname}${location.search}`);
    openModal("loginModal");
    return;
  }
  const accessToken = hash.get("access_token");
  if (accessToken) {
    try {
      assertSupabaseConfigured();
      const profile = await supabaseRequest("/auth/v1/user", { token: accessToken });
      updateAuthSession({
        access_token: accessToken,
        refresh_token: hash.get("refresh_token"),
        expires_at: Date.now() + (Number(hash.get("expires_in")) || 3600) * 1000,
        user: { email: profile.email },
      });
      history.replaceState(null, "", `${location.pathname}${location.search}`);
      closePanels();
      showToast(`Email ${profile.email} berhasil diverifikasi.`);
    } catch (error) {
      setAuthStatus(error.message, true);
      openModal("loginModal");
    }
    return;
  }

  if (!authSession || !authSession.access_token) return;
  try {
    let activeSession = authSession;
    if (!activeSession.expires_at || activeSession.expires_at < Date.now() + 60_000) {
      activeSession = await refreshAuthSession(activeSession);
    } else {
      const profile = await supabaseRequest("/auth/v1/user", { token: activeSession.access_token });
      activeSession = { ...activeSession, user: { email: profile.email } };
    }
    updateAuthSession(activeSession);
  } catch (error) {
    updateAuthSession(null);
    showToast(`Sesi login berakhir: ${error.message}`);
  }
}

function discountedPrice(price) {
  return user ? Math.round(price * (1 - DISCOUNT_RATE)) : price;
}

function menuRating(id) {
  const votes = ratings[id] || [];
  if (!votes.length) return { average: 0, count: 0 };
  return { average: votes.reduce((sum, value) => sum + value, 0) / votes.length, count: votes.length };
}

async function loadMenuRatings() {
  const requestVersion = ++ratingLoadVersion;
  const records = await supabaseRequest("/rest/v1/menu_ratings?select=menu_id,rating");
  if (!Array.isArray(records)) throw new Error("Format data rating dari Supabase tidak valid.");

  const nextRatings = {};
  records.forEach(({ menu_id: menuId, rating }) => {
    if (!nextRatings[menuId]) nextRatings[menuId] = [];
    nextRatings[menuId].push(Number(rating));
  });
  if (requestVersion !== ratingLoadVersion) return;
  ratings = nextRatings;
  renderMenu();
}

function renderMenu() {
  byId("discountPromo").textContent = user
    ? "Diskon 5% aktif otomatis untuk akunmu."
    : "Masuk dengan email untuk diskon 5% di setiap menu.";
  byId("menuPromo").textContent = user
    ? "Diskon 5% sudah diterapkan otomatis pada harga menu."
    : "Temukan hidangan favoritmu. Masuk dengan email untuk mendapatkan diskon 5%.";
  byId("menuNote").textContent = user
    ? "Harga katalog dapat disesuaikan. Diskon 5% otomatis berlaku."
    : "Harga katalog dapat disesuaikan. Masuk dengan email untuk membuka diskon 5%.";
  const query = byId("menuSearch").value.trim().toLocaleLowerCase("id");
  const visible = menu.filter((item) => {
    const categoryMatches = selectedCategory === "Semua"
      || (selectedCategory === "Seafood" && item.category === "Seafood")
      || (selectedCategory === "Lauk" && item.category === "Lauk")
      || (selectedCategory === "Minuman" && item.category === "Minuman");
    return categoryMatches && item.name.toLocaleLowerCase("id").includes(query);
  });

  if (!visible.length) {
    byId("menuGrid").innerHTML = '<div class="menu-empty">Menu tidak ditemukan. Coba kata pencarian lainnya.</div>';
    return;
  }

  byId("menuGrid").innerHTML = visible.map((item) => {
    const rating = menuRating(item.id);
    const ratingLabel = rating.count
      ? `<span>★ ${rating.average.toFixed(1)} (${rating.count})</span>`
      : '<span>Belum ada rating</span>';
    const discountBadge = user ? '<span class="discount-badge">−5%</span>' : "";
    const originalPrice = user ? `<del>${rupiah(item.price)}</del>` : "";
    return `<article class="menu-card">
      <div class="menu-photo"><img src="${item.image}" alt="${item.name}" loading="lazy">${discountBadge}</div>
      <div class="menu-details">
        <span class="menu-category">${item.category}</span>
        <h3>${item.name}</h3>
        <div class="rating-line">★ ${ratingLabel}<button class="rate-button" data-rate="${item.id}" aria-label="Beri rating untuk ${item.name}">Beri rating</button></div>
        <div class="menu-bottom"><div class="price-block"><strong>${rupiah(discountedPrice(item.price))}</strong>${originalPrice}</div><button class="add-button" data-add="${item.id}" aria-label="Tambah ${item.name} ke keranjang">+</button></div>
      </div>
    </article>`;
  }).join("");
}

function cartTotals() {
  const subtotal = menu.reduce((sum, item) => sum + item.price * (cart[item.id] || 0), 0);
  const discount = user ? Math.round(subtotal * DISCOUNT_RATE) : 0;
  return { subtotal, discount, total: subtotal - discount };
}

function renderCart() {
  const entries = menu.filter((item) => cart[item.id] > 0);
  const itemCount = entries.reduce((sum, item) => sum + cart[item.id], 0);
  const totals = cartTotals();
  byId("cartCount").textContent = String(itemCount);
  byId("cartDrawer").classList.toggle("is-empty", entries.length === 0);
  byId("emptyCart").classList.toggle("visible", entries.length === 0);
  byId("cartItems").innerHTML = entries.map((item) => `
    <article class="cart-item">
      <img src="${item.image}" alt="">
      <div><h3>${item.name}</h3><p>${rupiah(discountedPrice(item.price))} / porsi</p>
        <div class="quantity-control"><button data-quantity="${item.id}" data-change="-1" aria-label="Kurangi ${item.name}">−</button><span>${cart[item.id]}</span><button data-quantity="${item.id}" data-change="1" aria-label="Tambah ${item.name}">+</button></div>
      </div>
      <button class="remove-item" data-remove="${item.id}" aria-label="Hapus ${item.name}">Hapus</button>
    </article>`).join("");
  byId("cartSubtotal").textContent = rupiah(totals.subtotal);
  byId("cartDiscountLabel").textContent = user ? "Diskon email 5%" : "Diskon 5% setelah masuk";
  byId("cartDiscount").textContent = totals.discount ? `−${rupiah(totals.discount)}` : rupiah(0);
  byId("cartTotal").textContent = rupiah(totals.total);
  byId("pointsEstimate").textContent = user
    ? `Kamu akan mendapat +${Math.floor(totals.total / POINTS_PER_RUPIAH)} poin dari pesanan ini.`
    : "Pesan tanpa email, atau masuk untuk diskon 5% dan mengumpulkan poin.";
  byId("cartUser").innerHTML = user
    ? `Masuk sebagai <strong>${escapeHtml(user)}</strong> · ${points} poin`
    : "Checkout bisa tanpa email. Masuk untuk diskon dan poin.";
  saveStored(STORAGE_KEYS.cart, cart);
}

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character]);
}

function showToast(message) {
  const toast = byId("toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2800);
}

function syncOverlay() {
  const drawerOpen = byId("cartDrawer").classList.contains("open");
  const modalOpen = [...document.querySelectorAll(".modal")].some((modal) => !modal.hidden);
  const open = drawerOpen || modalOpen;
  byId("overlay").hidden = !open;
  document.body.classList.toggle("locked", open);
}

function closePanels() {
  byId("cartDrawer").classList.remove("open");
  byId("cartDrawer").setAttribute("aria-hidden", "true");
  document.querySelectorAll(".modal").forEach((modal) => { modal.hidden = true; });
  syncOverlay();
}

function openModal(id) {
  byId("cartDrawer").classList.remove("open");
  byId("cartDrawer").setAttribute("aria-hidden", "true");
  document.querySelectorAll(".modal").forEach((modal) => { modal.hidden = true; });
  byId(id).hidden = false;
  syncOverlay();
  const input = byId(id).querySelector("input");
  if (input) setTimeout(() => input.focus(), 0);
}

function addToCart(id) {
  cart[id] = (cart[id] || 0) + 1;
  renderCart();
  const item = menu.find((entry) => entry.id === id);
  showToast(`${item.name} ditambahkan ke keranjang.`);
}

function updateQuantity(id, change) {
  cart[id] = (cart[id] || 0) + change;
  if (cart[id] <= 0) delete cart[id];
  renderCart();
}

function openCart() {
  renderCart();
  byId("cartDrawer").classList.add("open");
  byId("cartDrawer").setAttribute("aria-hidden", "false");
  syncOverlay();
}

function requireLogin() {
  if (user) return true;
  openModal("loginModal");
  showToast("Masuk dengan email, lalu ulangi tindakan tadi.");
  return false;
}

function rateMenu(id) {
  if (!requireLogin()) return;
  ratingMenuId = id;
  selectedRating = 0;
  const item = menu.find((entry) => entry.id === id);
  byId("ratingMenuName").textContent = item.name;
  byId("ratingStars").querySelectorAll("[data-rating]").forEach((button) => {
    button.classList.remove("selected");
    button.setAttribute("aria-pressed", "false");
  });
  byId("submitRating").disabled = true;
  openModal("ratingModal");
}

async function submitRating() {
  if (!ratingMenuId || !selectedRating) return;
  const menuId = ratingMenuId;
  const rating = selectedRating;
  const submitButton = byId("submitRating");
  submitButton.disabled = true;
  try {
    if (!authSession || !authSession.access_token) {
      throw new Error("Sesi login tidak tersedia. Silakan masuk kembali.");
    }
    await supabaseRequest("/rest/v1/menu_ratings?on_conflict=menu_id,user_id", {
      method: "POST",
      token: authSession.access_token,
      headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
      body: { menu_id: menuId, rating },
    });
    closePanels();
    ratingMenuId = null;
    selectedRating = 0;
    try {
      await loadMenuRatings();
      showToast("Terima kasih sudah memberikan rating!");
    } catch (error) {
      console.error("Rating tersimpan, tetapi daftar rating tidak dapat diperbarui.", error);
      showToast(`Rating tersimpan, tetapi tampilan belum bisa diperbarui: ${error.message}`);
    }
  } catch (error) {
    showToast(`Rating gagal disimpan: ${error.message}`);
  } finally {
    submitButton.disabled = !selectedRating;
  }
}

function completeOrder(method) {
  const items = menu.filter((item) => cart[item.id] > 0);
  if (!items.length) return;

  const totals = cartTotals();
  const earnedPoints = user ? Math.floor(totals.total / POINTS_PER_RUPIAH) : 0;
  const orderItems = items.map((item) => `${item.name} × ${cart[item.id]}`);
  const orderLines = orderItems.join("<br>");
  const isWhatsAppOrder = method === "WhatsApp";
  orderWhatsAppUrl = null;
  if (isWhatsAppOrder) {
    const orderNumber = `S48-${Date.now().toString(36).toUpperCase()}`;
    const message = [
      `Halo Seafood 48, saya ingin konfirmasi pesanan ${orderNumber}:`,
      ...orderItems.map((item) => `- ${item}`),
      `Subtotal: ${rupiah(totals.subtotal)}`,
      user ? `Diskon email 5%: -${rupiah(totals.discount)}` : "Diskon: tidak ada (masuk email untuk diskon 5%)",
      `Total: ${rupiah(totals.total)}`,
      "Mohon konfirmasi pesanan dan informasi pembayaran.",
    ].join("\n");
    orderWhatsAppUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
    byId("resultTitle").textContent = "Lanjutkan di WhatsApp";
    byId("resultText").textContent = "Kirim rincian pesanan ke restoran dan konfirmasi pembayaran melalui chat.";
    byId("resultIcon").textContent = "↗";
    const pointMessage = user ? "Poin dicatat setelah pembayaran dikonfirmasi." : "Masuk dengan email untuk mengumpulkan poin.";
    byId("orderReceipt").innerHTML = `<strong>Pesanan ${orderNumber}</strong><br>${orderLines}<br><strong>Total: ${rupiah(totals.total)}</strong><br>${pointMessage}`;
    byId("resultDone").textContent = "Kirim pesanan ke WhatsApp";
    byId("resultDone").href = orderWhatsAppUrl;
    byId("resultDone").target = "_blank";
    byId("resultDone").rel = "noopener";
  } else {
    if (user) {
      points += earnedPoints;
      pointsByUser[user] = points;
      saveStored(STORAGE_KEYS.points, pointsByUser);
    }
    byId("resultTitle").textContent = "Pesanan siap!";
    byId("resultText").textContent = "Tunjukkan ringkasan ini kepada kasir saat tiba di Seafood 48.";
    byId("resultIcon").textContent = "✓";
    const pointMessage = user ? `+${earnedPoints} poin · Saldo ${points} poin` : "Masuk dengan email untuk diskon 5% dan poin.";
    byId("orderReceipt").innerHTML = `<strong>Pembayaran di kasir</strong><br>${orderLines}<br><strong>Total: ${rupiah(totals.total)}</strong><br>${pointMessage}`;
    byId("resultDone").textContent = "Selesai";
    byId("resultDone").href = "#";
    byId("resultDone").removeAttribute("target");
    byId("resultDone").removeAttribute("rel");
    cart = {};
    saveStored(STORAGE_KEYS.cart, cart);
    renderCart();
  }
  openModal("resultModal");
}

function init() {
  byId("currentYear").textContent = String(new Date().getFullYear());
  byId("hoursList").innerHTML = hours.map(([day, time]) => `<div class="hours-row"><span>${day}</span><strong>${time}</strong></div>`).join("");
  const waUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent("Halo Seafood 48, saya ingin bertanya tentang reservasi.")}`;
  byId("reserveLink").href = waUrl;
  byId("contactLink").href = waUrl;
  byId("mapLink").href = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent("Jl. Raya Serpong Kilometer 7 No.89-2, Tangerang, Indonesia")}`;

  byId("categoryList").addEventListener("click", (event) => {
    const button = event.target.closest("[data-category]");
    if (!button) return;
    selectedCategory = button.dataset.category;
    byId("categoryList").querySelectorAll(".category").forEach((category) => category.classList.toggle("active", category === button));
    renderMenu();
  });
  byId("menuSearch").addEventListener("input", renderMenu);
  byId("menuGrid").addEventListener("click", (event) => {
    const addButton = event.target.closest("[data-add]");
    const rateButton = event.target.closest("[data-rate]");
    if (addButton) addToCart(addButton.dataset.add);
    if (rateButton) rateMenu(rateButton.dataset.rate);
  });
  byId("cartItems").addEventListener("click", (event) => {
    const quantityButton = event.target.closest("[data-quantity]");
    const removeButton = event.target.closest("[data-remove]");
    if (quantityButton) updateQuantity(quantityButton.dataset.quantity, Number(quantityButton.dataset.change));
    if (removeButton) {
      delete cart[removeButton.dataset.remove];
      renderCart();
    }
  });
  byId("cartButton").addEventListener("click", openCart);
  byId("loginButton").addEventListener("click", async () => {
    if (!authSession) {
      setAuthStatus("", false);
      openModal("loginModal");
      return;
    }
    try {
      await supabaseRequest("/auth/v1/logout", {
        method: "POST",
        token: authSession.access_token,
      });
    } catch (error) {
      showToast(`Tidak dapat mengakhiri sesi Supabase: ${error.message}`);
    }
    updateAuthSession(null);
    showToast("Kamu sudah keluar dari akun.");
  });
  byId("loginForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    await authenticateWithPassword(false);
  });
  byId("signupButton").addEventListener("click", async () => {
    if (!byId("loginForm").reportValidity()) return;
    await authenticateWithPassword(true);
  });
  byId("checkoutButton").addEventListener("click", () => {
    if (!cartTotals().total) return;
    byId("checkoutTotal").textContent = rupiah(cartTotals().total);
    openModal("checkoutModal");
  });
  byId("cashPayment").addEventListener("click", () => completeOrder("Kasir"));
  byId("whatsappPayment").addEventListener("click", () => completeOrder("WhatsApp"));
  byId("ratingStars").addEventListener("click", (event) => {
    const button = event.target.closest("[data-rating]");
    if (!button) return;
    selectedRating = Number(button.dataset.rating);
    byId("ratingStars").querySelectorAll("[data-rating]").forEach((star) => {
      const active = Number(star.dataset.rating) <= selectedRating;
      star.classList.toggle("selected", active);
      star.setAttribute("aria-pressed", String(Number(star.dataset.rating) === selectedRating));
    });
    byId("submitRating").disabled = false;
  });
  byId("submitRating").addEventListener("click", submitRating);
  byId("resultDone").addEventListener("click", (event) => {
    if (!orderWhatsAppUrl) {
      event.preventDefault();
      closePanels();
      return;
    }
    orderWhatsAppUrl = null;
    cart = {};
    saveStored(STORAGE_KEYS.cart, cart);
    renderCart();
    closePanels();
    showToast("Pesanan dibuka di WhatsApp. Poin dicatat setelah pembayaran dikonfirmasi.");
  });
  document.querySelectorAll("[data-close]").forEach((button) => button.addEventListener("click", closePanels));
  byId("overlay").addEventListener("click", closePanels);
  byId("emptyCart").querySelector("[data-shop]").addEventListener("click", () => {
    closePanels();
    byId("menu").scrollIntoView({ behavior: "smooth" });
  });
  byId("menuToggle").addEventListener("click", () => {
    const open = byId("mainNav").classList.toggle("open");
    byId("menuToggle").setAttribute("aria-expanded", String(open));
  });
  byId("mainNav").addEventListener("click", (event) => {
    if (event.target.closest("a")) {
      byId("mainNav").classList.remove("open");
      byId("menuToggle").setAttribute("aria-expanded", "false");
    }
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closePanels();
  });

  if (user) byId("loginButton").textContent = "Keluar";
  renderMenu();
  renderCart();
  initializeAuth();
  loadMenuRatings().catch((error) => {
    console.error("Tidak dapat memuat rating menu dari Supabase.", error);
    showToast(`Rating belum dapat dimuat: ${error.message}`);
  });
}

init();
