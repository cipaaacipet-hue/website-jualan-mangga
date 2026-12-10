// Data cadangan jika API belum merespons
const FALLBACK_PRODUCTS = [
  {
    id: 1,
    name: "Mangga Harum Manis Super",
    origin: "Probolinggo",
    category: "bestseller",
    price: 28000,
    unit: "kg",
    badge: "Terlaris",
    image: "https://images.unsplash.com/photo-1553279768-865429fa0078?auto=format&fit=crop&w=600&q=80",
    description: "Daging tebal, serat halus, rasa manis legit dengan aroma harum khas."
  },
  {
    id: 2,
    name: "Mangga Gedong Gincu",
    origin: "Cirebon",
    category: "bestseller",
    price: 35000,
    unit: "kg",
    badge: "Premium",
    image: "https://images.unsplash.com/photo-1601493700631-2b16ec4b4716?auto=format&fit=crop&w=600&q=80",
    description: "Kulit kemerahan eksotis, aroma wangi kuat, manis segar sedikit asam."
  },
  {
    id: 3,
    name: "Mangga Alpukat Klonal 21",
    origin: "Pasuruan",
    category: "bestseller",
    price: 32000,
    unit: "kg",
    badge: "Favorit",
    image: "https://images.unsplash.com/photo-1591073113125-e46713c829ed?auto=format&fit=crop&w=600&q=80",
    description: "Bisa dibelah melingkar dan disendok langsung seperti buah alpukat."
  },
  {
    id: 4,
    name: "Paket Hampers Box 5 Kg",
    origin: "Mix Pilihan",
    category: "paket",
    price: 135000,
    unit: "box",
    badge: "Hemat 15%",
    image: "https://images.unsplash.com/photo-1519996529931-28324d5a630e?auto=format&fit=crop&w=600&q=80",
    description: "Kemasan box eksklusif isi 5 kg mangga pilihan grade A, cocok untuk hadiah."
  }
];

let products = [];
let cart = JSON.parse(localStorage.getItem("mangga_cart")) || [];

const productGrid = document.getElementById("productGrid");
const cartItemsEl = document.getElementById("cartItems");
const cartCountEl = document.getElementById("cartCount");
const cartTotalEl = document.getElementById("cartTotal");
const cartDrawer = document.getElementById("cartDrawer");
const cartOverlay = document.getElementById("cartOverlay");

const formatRupiah = (num) => "Rp " + Number(num).toLocaleString("id-ID");

function showToast(msg) {
  const toast = document.getElementById("toast");
  toast.textContent = msg;
  toast.classList.add("show");
  setTimeout(() => toast.classList.remove("show"), 2600);
}

// Ambil produk dari backend /api/products (sesuai data/products.json)
async function loadProducts() {
  try {
    const res = await fetch("/api/products");
    if (!res.ok) throw new Error("Gagal memuat API");
    const data = await res.json();
    products = Array.isArray(data) && data.length > 0 ? data : FALLBACK_PRODUCTS;
  } catch (err) {
    products = FALLBACK_PRODUCTS;
  }
  renderProducts("all");
}

function renderProducts(filter = "all") {
  const filtered = filter === "all"
    ? products
    : products.filter((p) => (p.category || "bestseller") === filter);

  productGrid.innerHTML = filtered.map((p) => `
    <article class="product-card">
      <div class="product-img-wrap">
        ${p.badge ? `<span class="badge-tag">${p.badge}</span>` : ""}
        <img src="${p.image || FALLBACK_PRODUCTS[0].image}" alt="${p.name}" loading="lazy" />
      </div>
      <div class="product-body">
        <span class="product-origin">📍 ${p.origin || "Kebun Pilihan"}</span>
        <h3>${p.name}</h3>
        <p class="product-desc">${p.description || "Mangga segar petik langsung matang pohon."}</p>
        <div class="product-footer">
          <div class="price">${formatRupiah(p.price)} <small>/${p.unit || "kg"}</small></div>
          <button class="add-btn" onclick="addToCart(${p.id})">+ Keranjang</button>
        </div>
      </div>
    </article>
  `).join("");
}

function addToCart(id) {
  const item = products.find((p) => p.id === id);
  if (!item) return;

  const existing = cart.find((c) => c.id === id);
  if (existing) {
    existing.qty += 1;
  } else {
    cart.push({ id: item.id, name: item.name, price: item.price, unit: item.unit || "kg", qty: 1 });
  }
  saveCart();
  showToast(`🥭 ${item.name} ditambahkan!`);
}

function updateQty(id, delta) {
  const idx = cart.findIndex((c) => c.id === id);
  if (idx === -1) return;
  cart[idx].qty += delta;
  if (cart[idx].qty <= 0) cart.splice(idx, 1);
  saveCart();
}

function saveCart() {
  localStorage.setItem("mangga_cart", JSON.stringify(cart));
  renderCart();
}

function renderCart() {
  const totalQty = cart.reduce((sum, item) => sum + item.qty, 0);
  const totalPrice = cart.reduce((sum, item) => sum + item.price * item.qty, 0);

  cartCountEl.textContent = totalQty;
  cartTotalEl.textContent = formatRupiah(totalPrice);

  if (cart.length === 0) {
    cartItemsEl.innerHTML = `<p class="empty-cart">Keranjang masih kosong. Yuk pilih mangga dulu!</p>`;
    return;
  }

  cartItemsEl.innerHTML = cart.map((item) => `
    <div class="cart-item">
      <div>
        <strong>${item.name}</strong>
        <div style="font-size:0.85rem;color:#6b7280">${formatRupiah(item.price)} / ${item.unit}</div>
      </div>
      <div class="qty-controls">
        <button onclick="updateQty(${item.id}, -1)">-</button>
        <span>${item.qty}</span>
        <button onclick="updateQty(${item.id}, 1)">+</button>
      </div>
    </div>
  `).join("");
}

// Event Filter Tabs
document.getElementById("filterTabs").addEventListener("click", (e) => {
  if (!e.target.classList.contains("tab")) return;
  document.querySelectorAll(".tab").forEach((t) => t.classList.remove("active"));
  e.target.classList.add("active");
  renderProducts(e.target.dataset.filter);
});

// Buka / Tutup Drawer
const toggleCart = (open) => {
  cartDrawer.classList.toggle("open", open);
  cartOverlay.classList.toggle("open", open);
};
document.getElementById("openCartBtn").addEventListener("click", () => toggleCart(true));
document.getElementById("closeCartBtn").addEventListener("click", () => toggleCart(false));
cartOverlay.addEventListener("click", () => toggleCart(false));

// Submit Pesanan ke Backend (/api/orders)
document.getElementById("checkoutForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (cart.length === 0) return showToast("Keranjang masih kosong!");

  const orderPayload = {
    customerName: document.getElementById("customerName").value,
    customerPhone: document.getElementById("customerPhone").value,
    customerAddress: document.getElementById("customerAddress").value,
    items: cart,
    total: cart.reduce((sum, i) => sum + i.price * i.qty, 0),
    createdAt: new Date().toISOString()
  };

  try {
    await fetch("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(orderPayload)
    });
  } catch (err) {
    console.warn("Offline/Read-only mode:", err);
  }

  cart = [];
  saveCart();
  e.target.reset();
  toggleCart(false);
  showToast("✅ Pesanan berhasil dikirim! Kami segera menghubungi Anda.");
});

loadProducts();
renderCart();