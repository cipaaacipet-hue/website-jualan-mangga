const formatRupiah = (num) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0
  }).format(Number(num || 0));

const FALLBACK_PRODUCTS = [
  {
    id: 'asinan-mangga-kuah-pedas-segar',
    name: 'Asinan Mangga Kuah Pedas Segar',
    category: 'Asinan Mangga',
    badge: 'Terlaris',
    price: 16500,
    rating: '4.9',
    sold: '320+ terjual',
    image: '/images/asinan-mangga.jpg',
    description: 'Perpaduan segar mangga pilihan dengan kuah asam manis pedas yang pas di lidah.',
    variants: ['Pedas Sedang', 'Ekstra Pedas', 'Tidak Pedas']
  },
  {
    id: 'manisan-mangga-basah-klasik',
    name: 'Manisan Mangga Basah Klasik',
    category: 'Manisan Mangga',
    badge: 'Favorit',
    price: 18000,
    rating: '4.8',
    sold: '210+ terjual',
    image: '/images/manisan-basah.jpg',
    description: 'Potongan mangga kenyal manis segar dengan gula alami tanpa pengawet berlebih.',
    variants: ['Original Manis', 'Pedas Manis']
  },
  {
    id: 'mangga-harum-manis-segar-1kg',
    name: 'Mangga Harum Manis Segar (1kg)',
    category: 'Mangga Segar',
    badge: 'Segar',
    price: 28500,
    rating: '4.9',
    sold: '185+ terjual',
    image: '/images/mangga-segar.jpg',
    description: 'Mangga pilihan matang pohon dengan aroma harum dan daging buah tebal.',
    variants: ['Matang Siap Santap', 'Setengah Matang']
  },
  {
    id: 'mangga-muda-segar-bumbu-rujak',
    name: 'Mangga Muda Segar + Bumbu Rujak',
    category: 'Mangga Segar',
    badge: 'Segar',
    price: 17000,
    rating: '4.8',
    sold: '140+ terjual',
    image: '/images/mangga-muda-rujak.jpg',
    description: 'Mangga muda renyah berpadu bumbu rujak gula merah kacang yang gurih pedas.',
    variants: ['Bumbu Pedas Manis', 'Bumbu Sedang']
  },
  {
    id: 'manisan-mangga-kering-gula',
    name: 'Manisan Mangga Kering Gula',
    category: 'Manisan Mangga',
    badge: 'Favorit',
    price: 19500,
    rating: '4.7',
    sold: '160+ terjual',
    image: '/images/manisan-kering.jpg',
    description: 'Camilan manisan mangga kering praktis yang awet disimpan dan cocok untuk oleh-oleh.',
    variants: ['Original Gula', 'Asam Manis']
  },
  {
    id: 'asinan-mangga-kombo-special',
    name: 'Asinan Mangga Kombo Special',
    category: 'Asinan Mangga',
    badge: 'Terlaris',
    price: 25000,
    rating: '4.9',
    sold: '240+ terjual',
    image: '/images/asinan-mangga.jpg',
    description: 'Porsi lebih puas dengan campuran buah segar dan kuah khas yang menyegarkan.',
    variants: ['Sedang', 'Pedas']
  }
];

let products = [...FALLBACK_PRODUCTS];
let orders = [];
let activeCategory = 'Semua Produk';
let searchQuery = '';
let cart = JSON.parse(localStorage.getItem('manggaceria_cart') || '[]');

function showToast(msg) {
  const toast = document.getElementById('toast');
  if (!toast) return;
  toast.textContent = msg;
  toast.classList.add('show');
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => toast.classList.remove('show'), 2400);
}

function saveCart() {
  localStorage.setItem('manggaceria_cart', JSON.stringify(cart));
  renderCart();
}

function getCartTotals() {
  const subtotal = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
  const shipping = subtotal === 0 || subtotal >= 55000 ? 0 : 8000;
  return { subtotal, shipping, total: subtotal + shipping };
}

function addToCart(product, variant) {
  const chosenVariant = variant || (product.variants && product.variants[0]) || 'Standar';
  const existing = cart.find((i) => i.id === product.id && i.variant === chosenVariant);
  if (existing) {
    existing.qty += 1;
  } else {
    cart.push({
      id: product.id,
      name: product.name,
      price: Number(product.price),
      image: product.image,
      variant: chosenVariant,
      qty: 1
    });
  }
  saveCart();
  showToast(`Ditambahkan: ${product.name} (${chosenVariant})`);
}

function renderProducts() {
  const grid = document.getElementById('product-grid');
  if (!grid) return;

  const filtered = products.filter((p) => {
    const matchCat = activeCategory === 'Semua Produk' || p.category === activeCategory;
    const q = searchQuery.trim().toLowerCase();
    const matchQuery =
      !q ||
      p.name.toLowerCase().includes(q) ||
      p.category.toLowerCase().includes(q) ||
      (p.description || '').toLowerCase().includes(q);
    return matchCat && matchQuery;
  });

  if (filtered.length === 0) {
    grid.innerHTML = `<p class="muted">Tidak ada produk yang sesuai dengan pencarian.</p>`;
    return;
  }

  grid.innerHTML = filtered
    .map(
      (p) => `
      <article class="product-card">
        <div>
          <div class="product-thumb-wrap">
            <img src="${p.image}" alt="${p.name}" class="product-thumb" />
            ${p.badge ? `<span class="badge">${p.badge}</span>` : ''}
          </div>
          <div class="product-meta">
            <span>${p.category}</span>
            <span>★ ${p.rating || '4.9'} · ${p.sold || 'Baru'}</span>
          </div>
          <h3 class="product-title">${p.name}</h3>
          <p class="product-desc">${p.description || ''}</p>
        </div>
        <div>
          <div class="product-price">${formatRupiah(p.price)}</div>
          <div class="product-actions">
            <button type="button" class="btn btn-outline btn-sm" data-detail-id="${p.id}">Detail</button>
            <button type="button" class="btn btn-primary btn-sm" data-quick-add="${p.id}">+ Keranjang</button>
          </div>
        </div>
      </article>
    `
    )
    .join('');

  grid.querySelectorAll('[data-detail-id]').forEach((btn) => {
    btn.addEventListener('click', () => openProductModal(btn.dataset.detailId));
  });

  grid.querySelectorAll('[data-quick-add]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const prod = products.find((item) => item.id === btn.dataset.quickAdd);
      if (prod) addToCart(prod, prod.variants?.[0]);
    });
  });
}

function openProductModal(productId) {
  const prod = products.find((item) => item.id === productId);
  const modal = document.getElementById('product-modal');
  const body = document.getElementById('product-modal-body');
  if (!prod || !modal || !body) return;

  const variants = prod.variants && prod.variants.length ? prod.variants : ['Standar'];
  body.innerHTML = `
    <img src="${prod.image}" alt="${prod.name}" style="width:100%;height:210px;object-fit:cover;margin-bottom:14px;" />
    <span class="muted">${prod.category} · ★ ${prod.rating || '4.9'}</span>
    <h3 style="margin:6px 0;">${prod.name}</h3>
    <p class="muted" style="margin-bottom:12px;">${prod.description || ''}</p>
    <div class="product-price">${formatRupiah(prod.price)}</div>
    <div class="form-group" style="margin:12px 0 16px;">
      <label for="modal-variant-select">Pilih Varian</label>
      <select id="modal-variant-select" class="input">
        ${variants.map((v) => `<option value="${v}">${v}</option>`).join('')}
      </select>
    </div>
    <button type="button" class="btn btn-primary btn-block" id="modal-add-cart-btn">Tambah ke Keranjang</button>
  `;

  document.getElementById('modal-add-cart-btn').addEventListener('click', () => {
    const selectedVariant = document.getElementById('modal-variant-select').value;
    addToCart(prod, selectedVariant);
    closeModal('product-modal');
  });

  modal.classList.add('open');
  modal.setAttribute('aria-hidden', 'false');
}

function closeModal(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.classList.remove('open');
  el.setAttribute('aria-hidden', 'true');
}

function renderCart() {
  const countEl = document.getElementById('cart-count');
  const listEl = document.getElementById('cart-items');
  const subEl = document.getElementById('cart-subtotal');
  const shipEl = document.getElementById('cart-shipping');
  const totEl = document.getElementById('cart-total');

  const totalQty = cart.reduce((sum, item) => sum + item.qty, 0);
  if (countEl) countEl.textContent = String(totalQty);

  const { subtotal, shipping, total } = getCartTotals();
  if (subEl) subEl.textContent = formatRupiah(subtotal);
  if (shipEl) shipEl.textContent = shipping === 0 && subtotal > 0 ? 'Gratis' : formatRupiah(shipping);
  if (totEl) totEl.textContent = formatRupiah(total);

  if (!listEl) return;
  if (cart.length === 0) {
    listEl.innerHTML = `<p class="muted">Keranjang masih kosong.</p>`;
    return;
  }

  listEl.innerHTML = cart
    .map(
      (item, idx) => `
      <div class="cart-item">
        <div>
          <strong>${item.name}</strong>
          <div class="muted">Varian: ${item.variant}</div>
          <div class="muted">${formatRupiah(item.price)}</div>
          <div class="qty-controls">
            <button type="button" class="qty-btn" data-qty-dec="${idx}">-</button>
            <span>${item.qty}</span>
            <button type="button" class="qty-btn" data-qty-inc="${idx}">+</button>
          </div>
        </div>
        <button type="button" class="btn btn-sm btn-outline" data-remove-idx="${idx}">Hapus</button>
      </div>
    `
    )
    .join('');

  listEl.querySelectorAll('[data-qty-dec]').forEach((b) =>
    b.addEventListener('click', () => {
      const i = Number(b.dataset.qtyDec);
      if (cart[i].qty > 1) cart[i].qty -= 1;
      else cart.splice(i, 1);
      saveCart();
    })
  );

  listEl.querySelectorAll('[data-qty-inc]').forEach((b) =>
    b.addEventListener('click', () => {
      cart[Number(b.dataset.qtyInc)].qty += 1;
      saveCart();
    })
  );

  listEl.querySelectorAll('[data-remove-idx]').forEach((b) =>
    b.addEventListener('click', () => {
      cart.splice(Number(b.dataset.removeIdx), 1);
      saveCart();
    })
  );
}

function updatePaymentInstruction() {
  const select = document.getElementById('payment-method');
  const box = document.getElementById('payment-instruction');
  if (!select || !box) return;

  const val = select.value;
  if (val.includes('QRIS')) {
    box.innerHTML = `<strong>Info QRIS:</strong> Kode pesanan langsung aktif dilacak setelah dibuat. Status pembayaran akan diperbarui admin setelah pembayaran diverifikasi.`;
  } else if (val.includes('Transfer Bank')) {
    box.innerHTML = `<strong>Info Transfer Bank:</strong> BCA 1234567890 a.n. ManggaCeria. Pesanan tetap bisa dilacak langsung dan status pembayaran diperbarui admin.`;
  } else {
    box.innerHTML = `<strong>Info COD:</strong> Pembayaran dilakukan tunai/QR saat pesanan tiba. Status pengiriman tetap bisa dilacak.`;
  }
}

function openCheckout() {
  if (cart.length === 0) {
    showToast('Keranjang masih kosong.');
    return;
  }
  document.getElementById('cart-drawer')?.classList.remove('open');

  const { subtotal, shipping, total } = getCartTotals();
  document.getElementById('checkout-subtotal').textContent = formatRupiah(subtotal);
  document.getElementById('checkout-shipping').textContent = shipping === 0 ? 'Gratis' : formatRupiah(shipping);
  document.getElementById('checkout-total').textContent = formatRupiah(total);

  document.getElementById('checkout-form')?.classList.remove('hidden');
  document.getElementById('checkout-success')?.classList.add('hidden');
  updatePaymentInstruction();

  const modal = document.getElementById('checkout-modal');
  modal.classList.add('open');
  modal.setAttribute('aria-hidden', 'false');
}

function getStepIndex(orderStatus) {
  const s = String(orderStatus || '').toLowerCase();
  if (s.includes('selesai')) return 3;
  if (s.includes('kirim')) return 2;
  if (s.includes('proses')) return 1;
  return 0;
}

function renderTrackedOrder(order) {
  const container = document.getElementById('track-result');
  if (!container) return;

  if (!order) {
    container.innerHTML = `<p class="muted">Kode pesanan tidak ditemukan. Periksa kembali kode pesanan kamu.</p>`;
    return;
  }

  const steps = ['Menunggu Konfirmasi', 'Diproses', 'Dikirim', 'Selesai'];
  const currentIdx = getStepIndex(order.orderStatus);

  container.innerHTML = `
    <div class="track-detail">
      <div class="track-top">
        <div>
          <strong>Kode: ${order.code}</strong>
          <div class="muted">Penerima: ${order.customerName}</div>
        </div>
        <span class="status-pill">${order.orderStatus}</span>
      </div>

      <div class="stepper">
        ${steps
      .map(
        (label, idx) => `<div class="step ${idx <= currentIdx ? 'done' : ''}">${label}</div>`
      )
      .join('')}
      </div>

      <div class="track-meta-grid">
        <div><strong>Metode Bayar:</strong><br/>${order.paymentMethod}</div>
        <div><strong>Status Bayar:</strong><br/>${order.paymentStatus || 'Menunggu Verifikasi'}</div>
        <div><strong>Alamat:</strong><br/>${order.address}</div>
        <div><strong>Total:</strong><br/>${formatRupiah(order.total)}</div>
      </div>

      <div class="track-items">
        <strong>Item Pesanan:</strong>
        <ul style="margin-top:6px;">
          ${(order.items || [])
      .map(
        (item) =>
          `<li>• ${item.name} (${item.variant}) × ${item.qty} — ${formatRupiah(item.price * item.qty)}</li>`
      )
      .join('')}
        </ul>
      </div>
    </div>
  `;
}

function renderRecentOrders() {
  const list = document.getElementById('recent-orders-list');
  if (!list) return;

  if (!orders.length) {
    list.innerHTML = `<p class="muted">Belum ada data pesanan.</p>`;
    return;
  }

  list.innerHTML = orders
    .slice(0, 5)
    .map(
      (o) => `
      <button type="button" class="recent-order-item" data-track-code="${o.code}">
        <div>
          <strong>${o.code}</strong>
          <div class="muted">${o.paymentMethod}</div>
        </div>
        <span class="status-pill">${o.orderStatus}</span>
      </button>
    `
    )
    .join('');

  list.querySelectorAll('[data-track-code]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const code = btn.dataset.trackCode;
      const input = document.getElementById('track-code-input');
      if (input) input.value = code;
      trackOrderByCode(code);
    });
  });
}

async function trackOrderByCode(code) {
  const cleanCode = String(code || '').trim().toUpperCase();
  if (!cleanCode) return;

  try {
    const res = await fetch(`/api/orders/${encodeURIComponent(cleanCode)}`);
    if (res.ok) {
      const order = await res.json();
      renderTrackedOrder(order);
      return;
    }
  } catch (_) {
    // fallback ke data lokal
  }

  const localFound = orders.find((o) => String(o.code || '').toUpperCase() === cleanCode);
  renderTrackedOrder(localFound || null);
}

async function loadInitialData() {
  try {
    const [prodRes, ordRes] = await Promise.all([fetch('/api/products'), fetch('/api/orders')]);
    if (prodRes.ok) {
      const pData = await prodRes.json();
      if (Array.isArray(pData) && pData.length) products = pData;
    }
    if (ordRes.ok) {
      const oData = await ordRes.json();
      if (Array.isArray(oData)) orders = oData;
    }
  } catch (_) {
    // gunakan data bawaan jika berjalan statis
  }

  renderProducts();
  renderCart();
  renderRecentOrders();
  if (orders.length > 0) {
    renderTrackedOrder(orders[0]);
  }
}

document.addEventListener('DOMContentLoaded', () => {
  loadInitialData();

  document.querySelectorAll('#category-tabs .tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#category-tabs .tab-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      activeCategory = btn.dataset.category;
      renderProducts();
    });
  });

  document.getElementById('search-product')?.addEventListener('input', (e) => {
    searchQuery = e.target.value;
    renderProducts();
  });

  const drawer = document.getElementById('cart-drawer');
  document.getElementById('btn-open-cart')?.addEventListener('click', () => {
    renderCart();
    drawer?.classList.add('open');
  });
  document.getElementById('btn-close-cart')?.addEventListener('click', () => {
    drawer?.classList.remove('open');
  });
  document.getElementById('cart-backdrop')?.addEventListener('click', () => {
    drawer?.classList.remove('open');
  });

  document.getElementById('btn-quick-track')?.addEventListener('click', () => {
    document.getElementById('lacak-pesanan')?.scrollIntoView({ behavior: 'smooth' });
  });

  document.querySelectorAll('[data-close-modal]').forEach((el) => {
    el.addEventListener('click', () => closeModal(el.dataset.closeModal));
  });

  document.getElementById('btn-open-checkout')?.addEventListener('click', openCheckout);
  document.getElementById('payment-method')?.addEventListener('change', updatePaymentInstruction);

  document.getElementById('checkout-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const { subtotal, shipping, total } = getCartTotals();
    const payload = {
      customerName: document.getElementById('customer-name').value.trim(),
      phone: document.getElementById('customer-phone').value.trim(),
      address: document.getElementById('customer-address').value.trim(),
      paymentMethod: document.getElementById('payment-method').value,
      notes: document.getElementById('order-notes').value.trim(),
      items: cart.map((item) => ({
        name: item.name,
        variant: item.variant,
        qty: item.qty,
        price: item.price
      }))
    };

    let createdOrder = null;
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        createdOrder = await res.json();
      }
    } catch (_) {
      // fallback lokal jika API tidak aktif
    }

    if (!createdOrder) {
      createdOrder = {
        code: `MNG-LOKAL-${Date.now().toString().slice(-4)}`,
        ...payload,
        paymentStatus: payload.paymentMethod.includes('COD')
          ? 'Bayar Saat Terima'
          : 'Menunggu Pembayaran / Verifikasi',
        orderStatus: 'Menunggu Konfirmasi',
        subtotal,
        shipping,
        total,
        createdAt: new Date().toISOString()
      };
    }

    orders.unshift(createdOrder);
    cart = [];
    saveCart();
    renderRecentOrders();
    renderTrackedOrder(createdOrder);

    document.getElementById('checkout-form').classList.add('hidden');
    const successBox = document.getElementById('checkout-success');
    successBox.classList.remove('hidden');
    successBox.innerHTML = `
      <strong>Pesanan Berhasil Dibuat!</strong>
      <p style="margin:6px 0;">Kode Pesanan: <strong>${createdOrder.code}</strong></p>
      <p class="muted" style="margin-bottom:10px;">Metode: ${createdOrder.paymentMethod} · Status: ${createdOrder.orderStatus}</p>
      <button type="button" class="btn btn-primary btn-sm" id="btn-track-created">Lacak Pesanan Ini</button>
    `;

    document.getElementById('btn-track-created')?.addEventListener('click', () => {
      closeModal('checkout-modal');
      document.getElementById('track-code-input').value = createdOrder.code;
      renderTrackedOrder(createdOrder);
      document.getElementById('lacak-pesanan')?.scrollIntoView({ behavior: 'smooth' });
    });
  });

  document.getElementById('track-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const code = document.getElementById('track-code-input').value;
    trackOrderByCode(code);
  });
});