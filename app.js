const FREE_SHIPPING_THRESHOLD = 50000;
const FLAT_SHIPPING_FEE = 8000;

const state = {
  products: [],
  cart: JSON.parse(localStorage.getItem('manggaceria_cart') || '[]'),
  activeCategory: 'semua',
  searchQuery: '',
  sortBy: 'terlaris',
  lastOrderCode: null
};

const formatRp = (num) => `Rp ${Number(num || 0).toLocaleString('id-ID')}`;

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function showToast(message) {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.classList.remove('hidden');
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => {
    toast.classList.add('hidden');
  }, 2800);
}

function saveCart() {
  localStorage.setItem('manggaceria_cart', JSON.stringify(state.cart));
  renderCart();
}

/* ==================== API Calls ==================== */
async function fetchProducts() {
  const params = new URLSearchParams();
  if (state.activeCategory !== 'semua') params.set('category', state.activeCategory);
  if (state.searchQuery.trim()) params.set('search', state.searchQuery.trim());
  if (state.sortBy) params.set('sort', state.sortBy);

  const res = await fetch(`/api/products?${params.toString()}`);
  if (!res.ok) throw new Error('Gagal memuat produk');
  state.products = await res.json();
  renderProducts();
}

async function fetchTestimonials() {
  try {
    const res = await fetch('/api/testimonials');
    const items = await res.json();
    const grid = document.getElementById('testimonials-grid');
    grid.innerHTML = items.map(t => `
      <article class="testimonial-card">
        <div class="testimonial-stars">${'★'.repeat(t.rating)}</div>
        <p class="testimonial-quote">"${escapeHtml(t.comment)}"</p>
        <div class="testimonial-user">
          <div class="avatar-circle">${escapeHtml(t.name.charAt(0))}</div>
          <div>
            <strong>${escapeHtml(t.name)} • ${escapeHtml(t.city)}</strong>
            <small>Membeli: ${escapeHtml(t.product)}</small>
          </div>
        </div>
      </article>
    `).join('');
  } catch (err) {
    console.error(err);
  }
}

async function fetchRecentOrders() {
  try {
    const res = await fetch('/api/orders');
    const orders = await res.json();
    const list = document.getElementById('recent-orders-list');
    if (!orders.length) {
      list.innerHTML = '<p class="muted">Belum ada pesanan masuk.</p>';
      return;
    }

    list.innerHTML = orders.slice(0, 5).map(o => `
      <div class="order-mini-card" data-track-code="${escapeHtml(o.orderCode)}">
        <div>
          <strong>${escapeHtml(o.orderCode)} — ${escapeHtml(o.customerName)}</strong>
          <small>${o.items.length} menu • ${formatRp(o.total)}</small>
        </div>
        <span class="status-badge">${escapeHtml(o.status)}</span>
      </div>
    `).join('');

    list.querySelectorAll('[data-track-code]').forEach(el => {
      el.addEventListener('click', () => {
        const code = el.getAttribute('data-track-code');
        document.getElementById('track-input').value = code;
        trackOrder(code);
      });
    });
  } catch (err) {
    console.error(err);
  }
}

async function trackOrder(code) {
  const resultBox = document.getElementById('track-result');
  resultBox.classList.remove('hidden');
  resultBox.innerHTML = '<p>Mencari pesanan...</p>';

  try {
    const res = await fetch(`/api/orders/${encodeURIComponent(code.trim())}`);
    const data = await res.json();
    if (!res.ok) {
      resultBox.innerHTML = `<p style="color:#b91c1c;font-weight:700;">${escapeHtml(data.message || 'Pesanan tidak ditemukan')}</p>`;
      return;
    }

    const steps = ['Diproses', 'Dikemas', 'Dikirim', 'Selesai'];
    const activeIdx = steps.indexOf(data.status);

    resultBox.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
        <strong>Kode: ${escapeHtml(data.orderCode)}</strong>
        <span class="status-badge">${escapeHtml(data.status)}</span>
      </div>
      <p style="margin-top:6px;font-size:0.86rem;">
        Penerima: <strong>${escapeHtml(data.customerName)}</strong> (${escapeHtml(data.paymentMethod)})
      </p>
      <div class="status-steps">
        ${steps.map((step, i) => `
          <div class="status-step ${i <= activeIdx ? 'active' : ''}">${escapeHtml(step)}</div>
        `).join('')}
      </div>
      <div style="font-size:0.84rem;border-top:1px dashed #a7f3d0;padding-top:10px;">
        ${data.items.map(it => `
          <div style="display:flex;justify-content:space-between;margin-bottom:4px;">
            <span>${escapeHtml(it.name)} (${escapeHtml(it.option)}) x${it.qty}</span>
            <strong>${formatRp(it.subtotal)}</strong>
          </div>
        `).join('')}
        <div style="display:flex;justify-content:space-between;margin-top:8px;color:#14532d;font-weight:800;">
          <span>Total Pembayaran</span>
          <span>${formatRp(data.total)}</span>
        </div>
      </div>
    `;
  } catch (err) {
    resultBox.innerHTML = '<p style="color:#b91c1c;">Gagal mengambil data pesanan.</p>';
  }
}

/* ==================== Render Products ==================== */
function renderProducts() {
  const grid = document.getElementById('product-grid');
  if (!state.products.length) {
    grid.innerHTML = `
      <div class="empty-state">
        <h3>Produk tidak ditemukan</h3>
        <p>Coba ubah kata kunci pencarian atau pilih kategori lain.</p>
      </div>
    `;
    return;
  }

  grid.innerHTML = state.products.map(p => {
    const discountPct = p.originalPrice && p.originalPrice > p.price
      ? Math.round(((p.originalPrice - p.price) / p.originalPrice) * 100)
      : 0;
    const isOut = p.stock <= 0;
    const isLow = p.stock > 0 && p.stock <= 5;
    const options = Array.isArray(p.options) && p.options.length ? p.options : ['Standar'];

    return `
      <article class="product-card" data-product-id="${p.id}">
        <div class="product-thumb" data-detail-id="${p.id}">
          <img src="${escapeHtml(p.image)}" alt="${escapeHtml(p.name)}" onerror="this.src='/images/mangga-segar.jpg'" />
          ${p.badge ? `<span class="badge-pill">${escapeHtml(p.badge)}</span>` : ''}
          ${discountPct > 0 ? `<span class="discount-pill">Hemat ${discountPct}%</span>` : ''}
        </div>
        <div class="product-body">
          <div class="product-meta">
            <span class="cat-chip">${escapeHtml(p.categoryLabel)} • ${escapeHtml(p.weight)}</span>
            <span class="rating-text">★ ${p.rating} (${p.sold || 0} terjual)</span>
          </div>
          <h3 class="product-title" data-detail-id="${p.id}">${escapeHtml(p.name)}</h3>
          <p class="product-desc">${escapeHtml(p.shortDesc)}</p>

          <div class="variant-row">
            <select class="variant-select" id="opt-${p.id}" aria-label="Pilih varian ${escapeHtml(p.name)}">
              ${options.map(opt => `<option value="${escapeHtml(opt)}">${escapeHtml(opt)}</option>`).join('')}
            </select>
            <span class="stock-label ${isLow || isOut ? 'low' : ''}">
              ${isOut ? 'Stok Habis' : `Stok: ${p.stock}`}
            </span>
          </div>

          <div class="product-footer">
            <div class="price-wrap">
              ${p.originalPrice > p.price ? `<span class="price-old">${formatRp(p.originalPrice)}</span>` : ''}
              <span class="price-now">${formatRp(p.price)}</span>
            </div>
            <div class="card-actions">
              <button type="button" class="btn-detail" data-detail-id="${p.id}">Detail</button>
              <button type="button" class="btn-add" data-add-id="${p.id}" ${isOut ? 'disabled' : ''}>
                ${isOut ? 'Habis' : '+ Keranjang'}
              </button>
            </div>
          </div>
        </div>
      </article>
    `;
  }).join('');

  grid.querySelectorAll('[data-add-id]').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = Number(btn.getAttribute('data-add-id'));
      const select = document.getElementById(`opt-${id}`);
      const selectedOption = select ? select.value : 'Standar';
      addToCart(id, selectedOption);
    });
  });

  grid.querySelectorAll('[data-detail-id]').forEach(el => {
    el.addEventListener('click', () => {
      const id = Number(el.getAttribute('data-detail-id'));
      openProductModal(id);
    });
  });
}

/* ==================== Cart Logic ==================== */
function addToCart(productId, option) {
  const product = state.products.find(p => p.id === productId);
  if (!product || product.stock <= 0) {
    showToast('Maaf, stok produk sedang habis.');
    return;
  }

  const existing = state.cart.find(c => c.productId === productId && c.option === option);
  const currentTotalForProduct = state.cart
    .filter(c => c.productId === productId)
    .reduce((sum, item) => sum + item.qty, 0);

  if (currentTotalForProduct + 1 > product.stock) {
    showToast(`Maksimal stok tersisa untuk ${product.name} adalah ${product.stock}.`);
    return;
  }

  if (existing) {
    existing.qty += 1;
  } else {
    state.cart.push({
      productId: product.id,
      name: product.name,
      price: product.price,
      image: product.image,
      option,
      qty: 1
    });
  }

  saveCart();
  showToast(`"${product.name}" ditambahkan ke keranjang!`);
}

function updateCartQty(index, delta) {
  const item = state.cart[index];
  if (!item) return;

  const nextQty = item.qty + delta;
  if (nextQty <= 0) {
    state.cart.splice(index, 1);
  } else {
    const product = state.products.find(p => p.id === item.productId);
    if (product && delta > 0) {
      const totalForProduct = state.cart
        .filter(c => c.productId === item.productId)
        .reduce((sum, c) => sum + c.qty, 0);
      if (totalForProduct + delta > product.stock) {
        showToast(`Stok "${product.name}" hanya tersisa ${product.stock}.`);
        return;
      }
    }
    item.qty = nextQty;
  }
  saveCart();
}

function renderCart() {
  const countEl = document.getElementById('cart-count');
  const itemsEl = document.getElementById('cart-items');
  const subtotalEl = document.getElementById('cart-subtotal');
  const shippingEl = document.getElementById('cart-shipping');
  const totalEl = document.getElementById('cart-total');
  const checkoutBtn = document.getElementById('checkout-open-btn');
  const shippingText = document.getElementById('shipping-text');
  const shippingProgress = document.getElementById('shipping-progress');

  const totalCount = state.cart.reduce((sum, i) => sum + i.qty, 0);
  const subtotal = state.cart.reduce((sum, i) => sum + (i.price * i.qty), 0);
  const shippingFee = subtotal === 0 ? 0 : (subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : FLAT_SHIPPING_FEE);
  const total = subtotal + shippingFee;

  countEl.textContent = totalCount;
  subtotalEl.textContent = formatRp(subtotal);
  shippingEl.textContent = subtotal === 0 ? 'Rp 0' : (shippingFee === 0 ? 'GRATIS 🎉' : formatRp(shippingFee));
  totalEl.textContent = formatRp(total);
  checkoutBtn.disabled = state.cart.length === 0;

  if (subtotal >= FREE_SHIPPING_THRESHOLD) {
    shippingText.textContent = '🎉 Selamat! Kamu dapat GRATIS ONGKIR!';
    shippingProgress.style.width = '100%';
  } else {
    const remaining = FREE_SHIPPING_THRESHOLD - subtotal;
    const pct = Math.min(100, Math.round((subtotal / FREE_SHIPPING_THRESHOLD) * 100));
    shippingText.textContent = `Tambah ${formatRp(remaining)} lagi untuk Gratis Ongkir!`;
    shippingProgress.style.width = `${pct}%`;
  }

  if (!state.cart.length) {
    itemsEl.innerHTML = `
      <div class="cart-empty">
        <p style="font-size:2.4rem;margin-bottom:8px;">🥭</p>
        <strong>Keranjang masih kosong</strong>
        <p style="font-size:0.86rem;margin-top:4px;">Yuk pilih manisan, asinan, atau mangga segar favoritmu!</p>
      </div>
    `;
    return;
  }

  itemsEl.innerHTML = state.cart.map((item, idx) => `
    <div class="cart-item">
      <img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.name)}" onerror="this.src='/images/mangga-segar.jpg'" />
      <div class="cart-item-info">
        <h4>${escapeHtml(item.name)}</h4>
        <div class="cart-item-opt">Varian: ${escapeHtml(item.option)}</div>
        <div class="cart-item-bottom">
          <strong>${formatRp(item.price * item.qty)}</strong>
          <div style="display:flex;align-items:center;gap:8px;">
            <div class="qty-control">
              <button type="button" data-qty-idx="${idx}" data-delta="-1">−</button>
              <span>${item.qty}</span>
              <button type="button" data-qty-idx="${idx}" data-delta="1">+</button>
            </div>
            <button type="button" class="remove-item-btn" data-remove-idx="${idx}">Hapus</button>
          </div>
        </div>
      </div>
    </div>
  `).join('');

  itemsEl.querySelectorAll('[data-qty-idx]').forEach(btn => {
    btn.addEventListener('click', () => {
      updateCartQty(Number(btn.getAttribute('data-qty-idx')), Number(btn.getAttribute('data-delta')));
    });
  });

  itemsEl.querySelectorAll('[data-remove-idx]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.cart.splice(Number(btn.getAttribute('data-remove-idx')), 1);
      saveCart();
    });
  });
}

/* ==================== Modals & Drawer ==================== */
function openCartDrawer() {
  document.getElementById('cart-overlay').classList.remove('hidden');
  document.getElementById('cart-drawer').classList.add('open');
  document.getElementById('cart-drawer').setAttribute('aria-hidden', 'false');
}

function closeCartDrawer() {
  document.getElementById('cart-overlay').classList.add('hidden');
  document.getElementById('cart-drawer').classList.remove('open');
  document.getElementById('cart-drawer').setAttribute('aria-hidden', 'true');
}

function openModal(id) {
  document.getElementById(id).classList.remove('hidden');
}

function closeModal(id) {
  document.getElementById(id).classList.add('hidden');
}

function openProductModal(productId) {
  const p = state.products.find(item => item.id === productId);
  if (!p) return;
  const options = Array.isArray(p.options) && p.options.length ? p.options : ['Standar'];
  const body = document.getElementById('product-modal-body');

  body.innerHTML = `
    <div class="product-detail-layout">
      <img src="${escapeHtml(p.image)}" alt="${escapeHtml(p.name)}" onerror="this.src='/images/mangga-segar.jpg'" />
      <div>
        <span class="cat-chip">${escapeHtml(p.categoryLabel)} • ${escapeHtml(p.weight)}</span>
        <h3 style="margin:10px 0 8px;font-size:1.35rem;">${escapeHtml(p.name)}</h3>
        <p style="font-size:0.86rem;color:var(--text-muted);margin-bottom:10px;">
          ★ ${p.rating} • ${p.sold || 0} terjual • Stok tersedia: ${p.stock}
        </p>
        <div style="margin-bottom:12px;">
          ${p.originalPrice > p.price ? `<span class="price-old" style="margin-right:8px;">${formatRp(p.originalPrice)}</span>` : ''}
          <span class="price-now" style="font-size:1.35rem;">${formatRp(p.price)}</span>
        </div>
        <p style="font-size:0.9rem;color:var(--text-dark);margin-bottom:16px;">${escapeHtml(p.description)}</p>
        <label style="display:flex;flex-direction:column;gap:6px;font-size:0.85rem;font-weight:700;margin-bottom:14px;">
          Pilih Varian / Level:
          <select id="modal-opt-select" class="variant-select" style="padding:10px 12px;">
            ${options.map(opt => `<option value="${escapeHtml(opt)}">${escapeHtml(opt)}</option>`).join('')}
          </select>
        </label>
        <button type="button" class="btn-primary full-width" id="modal-add-btn" ${p.stock <= 0 ? 'disabled' : ''}>
          ${p.stock <= 0 ? 'Stok Habis' : '+ Tambah ke Keranjang'}
        </button>
      </div>
    </div>
  `;

  document.getElementById('modal-add-btn').addEventListener('click', () => {
    const selectedOpt = document.getElementById('modal-opt-select').value;
    addToCart(p.id, selectedOpt);
    closeModal('product-modal');
    openCartDrawer();
  });

  openModal('product-modal');
}

function openCheckoutModal() {
  closeCartDrawer();
  const subtotal = state.cart.reduce((sum, i) => sum + (i.price * i.qty), 0);
  const shippingFee = subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : FLAT_SHIPPING_FEE;
  const total = subtotal + shippingFee;

  document.getElementById('checkout-summary-box').innerHTML = `
    <div style="font-weight:700;margin-bottom:6px;color:var(--green-deep);">Ringkasan Belanja (${state.cart.length} jenis produk)</div>
    ${state.cart.map(i => `
      <div style="display:flex;justify-content:space-between;margin-bottom:4px;">
        <span>${escapeHtml(i.name)} (${escapeHtml(i.option)}) x${i.qty}</span>
        <span>${formatRp(i.price * i.qty)}</span>
      </div>
    `).join('')}
    <hr style="border:none;border-top:1px dashed #fde68a;margin:8px 0;" />
    <div style="display:flex;justify-content:space-between;">
      <span>Ongkos Kirim</span>
      <strong>${shippingFee === 0 ? 'GRATIS' : formatRp(shippingFee)}</strong>
    </div>
    <div style="display:flex;justify-content:space-between;font-size:1rem;color:var(--green-deep);margin-top:6px;">
      <strong>Total Bayar</strong>
      <strong>${formatRp(total)}</strong>
    </div>
  `;

  openModal('checkout-modal');
}

/* ==================== Admin Panel ==================== */
async function loadAdminData() {
  await fetchProducts();
  const prodList = document.getElementById('admin-products-list');
  prodList.innerHTML = state.products.map(p => `
    <div class="admin-row">
      <div>
        <strong>${escapeHtml(p.name)}</strong>
        <div style="font-size:0.78rem;color:var(--text-muted);">${escapeHtml(p.categoryLabel)} • Terjual ${p.sold || 0}</div>
      </div>
      <div class="admin-row-inputs">
        <label style="font-size:0.76rem;">Harga
          <input type="number" id="adm-price-${p.id}" value="${p.price}" />
        </label>
        <label style="font-size:0.76rem;">Stok
          <input type="number" id="adm-stock-${p.id}" value="${p.stock}" style="width:72px;" />
        </label>
        <button type="button" class="btn-ghost" data-save-prod="${p.id}">Simpan</button>
        <button type="button" class="btn-danger" data-del-prod="${p.id}">Hapus</button>
      </div>
    </div>
  `).join('');

  prodList.querySelectorAll('[data-save-prod]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const id = Number(btn.getAttribute('data-save-prod'));
      const price = Number(document.getElementById(`adm-price-${id}`).value);
      const stock = Number(document.getElementById(`adm-stock-${id}`).value);
      const res = await fetch(`/api/products/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ price, stock })
      });
      if (res.ok) {
        showToast('Harga & stok produk diperbarui!');
        await fetchProducts();
      }
    });
  });

  prodList.querySelectorAll('[data-del-prod]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const id = Number(btn.getAttribute('data-del-prod'));
      const res = await fetch(`/api/products/${id}`, { method: 'DELETE' });
      if (res.ok) {
        showToast('Produk dihapus.');
        await loadAdminData();
      }
    });
  });

  const ordRes = await fetch('/api/orders');
  const orders = await ordRes.json();
  const ordList = document.getElementById('admin-orders-list');
  const statuses = ['Diproses', 'Dikemas', 'Dikirim', 'Selesai', 'Dibatalkan'];

  ordList.innerHTML = orders.length ? orders.map(o => `
    <div class="admin-row">
      <div>
        <strong>${escapeHtml(o.orderCode)} — ${escapeHtml(o.customerName)}</strong>
        <div style="font-size:0.78rem;color:var(--text-muted);">${escapeHtml(o.phone)} • ${formatRp(o.total)}</div>
      </div>
      <div class="admin-row-inputs">
        <select data-order-status="${escapeHtml(o.orderCode)}">
          ${statuses.map(s => `<option value="${s}" ${o.status === s ? 'selected' : ''}>${s}</option>`).join('')}
        </select>
      </div>
    </div>
  `).join('') : '<p class="muted">Belum ada pesanan.</p>';

  ordList.querySelectorAll('[data-order-status]').forEach(sel => {
    sel.addEventListener('change', async () => {
      const code = sel.getAttribute('data-order-status');
      const res = await fetch(`/api/orders/${encodeURIComponent(code)}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: sel.value })
      });
      if (res.ok) {
        showToast(`Status ${code} diubah menjadi ${sel.value}`);
        fetchRecentOrders();
      }
    });
  });
}

/* ==================== Event Listeners ==================== */
document.addEventListener('DOMContentLoaded', () => {
  fetchProducts();
  fetchTestimonials();
  fetchRecentOrders();
  renderCart();

  // Category filter buttons
  document.getElementById('category-tabs').addEventListener('click', (e) => {
    const btn = e.target.closest('.tab-btn');
    if (!btn) return;
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    state.activeCategory = btn.getAttribute('data-category');
    fetchProducts();
  });

  // Search & sort
  let searchTimer;
  document.getElementById('search-input').addEventListener('input', (e) => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      state.searchQuery = e.target.value;
      fetchProducts();
    }, 220);
  });

  document.getElementById('sort-select').addEventListener('change', (e) => {
    state.sortBy = e.target.value;
    fetchProducts();
  });

  // Cart drawer controls
  document.getElementById('open-cart-btn').addEventListener('click', openCartDrawer);
  document.getElementById('close-cart-btn').addEventListener('click', closeCartDrawer);
  document.getElementById('cart-overlay').addEventListener('click', closeCartDrawer);
  document.getElementById('checkout-open-btn').addEventListener('click', openCheckoutModal);

  // Close modal buttons & backdrops
  document.querySelectorAll('[data-close]').forEach(el => {
    el.addEventListener('click', () => closeModal(el.getAttribute('data-close')));
  });

  // Checkout submit
  document.getElementById('checkout-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.target;
    const submitBtn = document.getElementById('submit-order-btn');
    submitBtn.disabled = true;
    submitBtn.textContent = 'Memproses pesanan...';

    const payload = {
      customerName: form.customerName.value,
      phone: form.phone.value,
      address: form.address.value,
      paymentMethod: form.paymentMethod.value,
      note: form.note.value,
      items: state.cart.map(i => ({
        productId: i.productId,
        option: i.option,
        qty: i.qty
      }))
    };

    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.message || 'Gagal membuat pesanan.');
        return;
      }

      state.cart = [];
      state.lastOrderCode = data.orderCode;
      saveCart();
      form.reset();
      closeModal('checkout-modal');

      document.getElementById('receipt-content').innerHTML = `
        <div style="display:flex;justify-content:space-between;margin-bottom:6px;">
          <span>Kode Pesanan:</span>
          <strong>${escapeHtml(data.orderCode)}</strong>
        </div>
        <div style="display:flex;justify-content:space-between;margin-bottom:6px;">
          <span>Nama Penerima:</span>
          <strong>${escapeHtml(data.customerName)}</strong>
        </div>
        <div style="display:flex;justify-content:space-between;margin-bottom:6px;">
          <span>Pembayaran:</span>
          <strong>${escapeHtml(data.paymentMethod)}</strong>
        </div>
        <div style="display:flex;justify-content:space-between;border-top:1px dashed #a7f3d0;padding-top:8px;margin-top:8px;">
          <span>Total Bayar:</span>
          <strong style="color:var(--green-deep);font-size:1.05rem;">${formatRp(data.total)}</strong>
        </div>
      `;

      openModal('receipt-modal');
      fetchProducts();
      fetchRecentOrders();
    } catch (err) {
      showToast('Terjadi gangguan koneksi ke server.');
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Konfirmasi & Buat Pesanan';
    }
  });

  // Track order button on receipt
  document.getElementById('track-new-order-btn').addEventListener('click', () => {
    closeModal('receipt-modal');
    if (state.lastOrderCode) {
      document.getElementById('track-input').value = state.lastOrderCode;
      trackOrder(state.lastOrderCode);
      document.getElementById('lacak').scrollIntoView({ behavior: 'smooth' });
    }
  });

  // Order tracking form
  document.getElementById('track-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const code = document.getElementById('track-input').value;
    if (code.trim()) trackOrder(code);
  });

  document.getElementById('sample-track-btn').addEventListener('click', () => {
    const code = 'MNG-20261204-001';
    document.getElementById('track-input').value = code;
    trackOrder(code);
  });

  document.getElementById('refresh-orders-btn').addEventListener('click', fetchRecentOrders);

  // Admin modal controls
  const openAdmin = () => {
    openModal('admin-modal');
    loadAdminData();
  };
  document.getElementById('open-admin-btn').addEventListener('click', openAdmin);
  document.getElementById('footer-admin-btn').addEventListener('click', openAdmin);

  document.querySelectorAll('.admin-tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.admin-tab-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.admin-panel').forEach(p => p.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById(`admin-tab-${btn.getAttribute('data-admin-tab')}`).classList.add('active');
    });
  });

  document.getElementById('admin-add-product-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.target;
    const payload = {
      name: form.name.value,
      category: form.category.value,
      price: Number(form.price.value),
      weight: form.weight.value || '300 gram',
      stock: Number(form.stock.value || 20),
      image: form.image.value,
      shortDesc: form.shortDesc.value
    };
    const res = await fetch('/api/products', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (res.ok) {
      form.reset();
      showToast('Produk baru berhasil ditambahkan!');
      await loadAdminData();
    } else {
      const err = await res.json();
      showToast(err.message || 'Gagal menambah produk.');
    }
  });
});
