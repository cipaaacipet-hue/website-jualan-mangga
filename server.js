const express = require('express');
const fs = require('fs');
const path = require('path');
const cors = require('cors');
const bodyParser = require('body-parser');

const app = express();
const PORT = process.env.PORT || 3000;
const HOST = '0.0.0.0';

const BUNDLED_DATA_DIR = path.join(__dirname, 'data');
const DATA_DIR = process.env.VERCEL ? path.join('/tmp', 'manggaceria-data') : BUNDLED_DATA_DIR;
const PRODUCTS_FILE = path.join(DATA_DIR, 'products.json');
const ORDERS_FILE = path.join(DATA_DIR, 'orders.json');
const PUBLIC_DIR = path.join(__dirname, 'public');

app.use(cors());
app.use(bodyParser.json());
app.use(express.static(PUBLIC_DIR));

// Rute halaman utama ke public/index.html
app.get('/', (req, res) => {
  const indexPath = path.join(PUBLIC_DIR, 'index.html');
  if (fs.existsSync(indexPath)) {
    return res.sendFile(indexPath);
  }
  const rootIndexPath = path.join(__dirname, 'index.html');
  if (fs.existsSync(rootIndexPath)) {
    return res.sendFile(rootIndexPath);
  }
  return res.status(404).send('index.html tidak ditemukan.');
});

// Ensure data directory and files exist
function ensureDataFiles() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(PRODUCTS_FILE)) {
    const bundledProducts = path.join(BUNDLED_DATA_DIR, 'products.json');
    const initialProducts = fs.existsSync(bundledProducts) ? fs.readFileSync(bundledProducts, 'utf8') : '[]';
    fs.writeFileSync(PRODUCTS_FILE, initialProducts, 'utf8');
  }
  if (!fs.existsSync(ORDERS_FILE)) {
    const bundledOrders = path.join(BUNDLED_DATA_DIR, 'orders.json');
    const initialOrders = fs.existsSync(bundledOrders) ? fs.readFileSync(bundledOrders, 'utf8') : '[]';
    fs.writeFileSync(ORDERS_FILE, initialOrders, 'utf8');
  }
}

function readJson(filePath) {
  ensureDataFiles();
  const raw = fs.readFileSync(filePath, 'utf8');
  return JSON.parse(raw.trim() || '[]');
}

function writeJson(filePath, data) {
  ensureDataFiles();
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
}

const CATEGORY_LABELS = {
  manisan: 'Manisan Mangga',
  asinan: 'Asinan Mangga',
  segar: 'Mangga Segar'
};

const VALID_STATUSES = ['Diproses', 'Dikemas', 'Dikirim', 'Selesai', 'Dibatalkan'];

// Testimonials data
const testimonials = [
  {
    id: 1,
    name: 'Salsa Amelia',
    city: 'Jakarta Selatan',
    product: 'Asinan Mangga Kuah Pedas Segar',
    rating: 5,
    comment: 'Kuahnya seger banget, pedes asem manisnya pas! Mangganya juga masih renyah kriuk pas sampai.'
  },
  {
    id: 2,
    name: 'Raka Pratama',
    city: 'Bandung',
    product: 'Manisan Mangga Basah Klasik',
    rating: 5,
    comment: 'Manisnya pakai gula asli jadi nggak bikin serik di tenggorokan. Dimakan dingin habis dari kulkas juara banget!'
  },
  {
    id: 3,
    name: 'Dinda Larasati',
    city: 'Bekasi',
    product: 'Mangga Harum Manis Segar (1 Kg)',
    rating: 5,
    comment: 'Mangganya wangi dan manis legit semua, nggak ada yang busuk. Packing aman rapi banget.'
  }
];

// GET all products with optional category, search, and sort filters
app.get('/api/products', (req, res) => {
  try {
    let products = readJson(PRODUCTS_FILE);
    const { category, search, sort } = req.query;

    if (category && category !== 'semua') {
      products = products.filter(p => p.category === category);
    }

    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      products = products.filter(p =>
        p.name.toLowerCase().includes(q) ||
        (p.shortDesc && p.shortDesc.toLowerCase().includes(q)) ||
        (p.categoryLabel && p.categoryLabel.toLowerCase().includes(q))
      );
    }

    if (sort === 'termurah') {
      products.sort((a, b) => a.price - b.price);
    } else if (sort === 'termahal') {
      products.sort((a, b) => b.price - a.price);
    } else if (sort === 'terlaris') {
      products.sort((a, b) => (b.sold || 0) - (a.sold || 0));
    }

    res.json(products);
  } catch (err) {
    res.status(500).json({ message: 'Gagal memuat daftar produk.' });
  }
});

// GET single product
app.get('/api/products/:id', (req, res) => {
  try {
    const products = readJson(PRODUCTS_FILE);
    const prod = products.find(p => p.id === parseInt(req.params.id, 10));
    if (!prod) return res.status(404).json({ message: 'Produk tidak ditemukan.' });
    res.json(prod);
  } catch (err) {
    res.status(500).json({ message: 'Gagal memuat detail produk.' });
  }
});

// POST create new product (Admin)
app.post('/api/products', (req, res) => {
  try {
    const { name, category, weight, price, originalPrice, stock, shortDesc, description, image, badge, options } = req.body;
    if (!name || !category || !price) {
      return res.status(400).json({ message: 'Nama, kategori, dan harga produk wajib diisi.' });
    }
    const products = readJson(PRODUCTS_FILE);
    const nextId = products.length > 0 ? Math.max(...products.map(p => p.id)) + 1 : 1;
    const numericPrice = Number(price);
    const numericOriginal = originalPrice ? Number(originalPrice) : Math.round(numericPrice * 1.15);

    const newProduct = {
      id: nextId,
      name: String(name).trim(),
      category: CATEGORY_LABELS[category] ? category : 'segar',
      categoryLabel: CATEGORY_LABELS[category] || 'Mangga Segar',
      badge: badge || 'Produk Baru',
      weight: weight || '300 gram',
      price: numericPrice,
      originalPrice: numericOriginal,
      stock: stock !== undefined ? Number(stock) : 20,
      sold: 0,
      rating: 5.0,
      image: image || '/images/mangga-segar.jpg',
      shortDesc: shortDesc || 'Olahan mangga segar pilihan dibuat higienis setiap hari.',
      description: description || shortDesc || 'Olahan mangga segar pilihan dibuat higienis setiap hari tanpa pengawet.',
      options: Array.isArray(options) && options.length > 0 ? options : ['Standar']
    };

    products.push(newProduct);
    writeJson(PRODUCTS_FILE, products);
    res.status(201).json(newProduct);
  } catch (err) {
    res.status(500).json({ message: 'Gagal menambahkan produk baru.' });
  }
});

// PATCH update product price or stock (Admin)
app.patch('/api/products/:id', (req, res) => {
  try {
    const products = readJson(PRODUCTS_FILE);
    const idx = products.findIndex(p => p.id === parseInt(req.params.id, 10));
    if (idx === -1) return res.status(404).json({ message: 'Produk tidak ditemukan.' });

    const { price, stock, name, badge } = req.body;
    if (price !== undefined) products[idx].price = Math.max(0, Number(price));
    if (stock !== undefined) products[idx].stock = Math.max(0, Number(stock));
    if (name !== undefined && String(name).trim()) products[idx].name = String(name).trim();
    if (badge !== undefined) products[idx].badge = String(badge).trim();

    writeJson(PRODUCTS_FILE, products);
    res.json(products[idx]);
  } catch (err) {
    res.status(500).json({ message: 'Gagal memperbarui produk.' });
  }
});

// DELETE product (Admin)
app.delete('/api/products/:id', (req, res) => {
  try {
    const products = readJson(PRODUCTS_FILE);
    const id = parseInt(req.params.id, 10);
    const filtered = products.filter(p => p.id !== id);
    if (filtered.length === products.length) {
      return res.status(404).json({ message: 'Produk tidak ditemukan.' });
    }
    writeJson(PRODUCTS_FILE, filtered);
    res.json({ message: 'Produk berhasil dihapus.' });
  } catch (err) {
    res.status(500).json({ message: 'Gagal menghapus produk.' });
  }
});

// GET testimonials
app.get('/api/testimonials', (req, res) => {
  res.json(testimonials);
});

// GET all orders (or search by ?code=)
app.get('/api/orders', (req, res) => {
  try {
    const orders = readJson(ORDERS_FILE);
    const { code } = req.query;
    if (code && code.trim()) {
      const q = code.trim().toLowerCase();
      const matched = orders.filter(o =>
        o.orderCode.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q)
      );
      return res.json(matched);
    }
    res.json([...orders].reverse());
  } catch (err) {
    res.status(500).json({ message: 'Gagal memuat data pesanan.' });
  }
});

// GET single order by orderCode
app.get('/api/orders/:code', (req, res) => {
  try {
    const orders = readJson(ORDERS_FILE);
    const code = req.params.code.trim().toUpperCase();
    const order = orders.find(o => o.orderCode.toUpperCase() === code);
    if (!order) return res.status(404).json({ message: 'Kode pesanan tidak ditemukan.' });
    res.json(order);
  } catch (err) {
    res.status(500).json({ message: 'Gagal mencari pesanan.' });
  }
});

// POST create a new order (Checkout)
app.post('/api/orders', (req, res) => {
  try {
    const { customerName, phone, address, paymentMethod, note, items } = req.body;

    if (!customerName || !phone || !address) {
      return res.status(400).json({ message: 'Nama, nomor WhatsApp/HP, dan alamat pengiriman wajib diisi.' });
    }
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: 'Keranjang belanja masih kosong.' });
    }

    const products = readJson(PRODUCTS_FILE);
    const orderItems = [];
    let subtotal = 0;

    for (const item of items) {
      const product = products.find(p => p.id === Number(item.productId));
      if (!product) {
        return res.status(400).json({ message: `Produk dengan ID ${item.productId} tidak ditemukan.` });
      }
      const qty = Math.max(1, parseInt(item.qty, 10) || 1);
      if (product.stock < qty) {
        return res.status(400).json({
          message: `Stok "${product.name}" tersisa ${product.stock}, tidak cukup untuk jumlah ${qty}.`
        });
      }

      const itemSubtotal = product.price * qty;
      subtotal += itemSubtotal;

      orderItems.push({
        productId: product.id,
        name: product.name,
        option: item.option || (product.options && product.options[0]) || 'Standar',
        price: product.price,
        qty,
        subtotal: itemSubtotal
      });
    }

    // Update product stock and sold count
    for (const orderItem of orderItems) {
      const product = products.find(p => p.id === orderItem.productId);
      product.stock -= orderItem.qty;
      product.sold = (product.sold || 0) + orderItem.qty;
    }
    writeJson(PRODUCTS_FILE, products);

    // Free shipping for subtotal >= 50.000
    const shippingFee = subtotal >= 50000 ? 0 : 8000;
    const total = subtotal + shippingFee;

    const orders = readJson(ORDERS_FILE);
    const today = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const sequence = String(orders.length + 1).padStart(3, '0');
    const orderCode = `MNG-${today}-${sequence}`;

    const newOrder = {
      orderCode,
      customerName: String(customerName).trim(),
      phone: String(phone).trim(),
      address: String(address).trim(),
      paymentMethod: paymentMethod || 'Transfer Bank',
      note: note ? String(note).trim() : '',
      items: orderItems,
      subtotal,
      shippingFee,
      total,
      status: 'Diproses',
      createdAt: new Date().toISOString()
    };

    orders.push(newOrder);
    writeJson(ORDERS_FILE, orders);

    res.status(201).json(newOrder);
  } catch (err) {
    res.status(500).json({ message: 'Terjadi kesalahan saat memproses pesanan.' });
  }
});

// PATCH update order status (Admin)
app.patch('/api/orders/:code/status', (req, res) => {
  try {
    const { status } = req.body;
    if (!VALID_STATUSES.includes(status)) {
      return res.status(400).json({ message: 'Status pesanan tidak valid.' });
    }
    const orders = readJson(ORDERS_FILE);
    const code = req.params.code.trim().toUpperCase();
    const order = orders.find(o => o.orderCode.toUpperCase() === code);
    if (!order) return res.status(404).json({ message: 'Pesanan tidak ditemukan.' });

    order.status = status;
    writeJson(ORDERS_FILE, orders);
    res.json(order);
  } catch (err) {
    res.status(500).json({ message: 'Gagal memperbarui status pesanan.' });
  }
});

if (!process.env.VERCEL) {
  app.listen(PORT, HOST, () => {
    console.log(`Server is running on http://${HOST}:${PORT}`);
  });
}

module.exports = app;