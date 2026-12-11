const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
app.use(express.json());

const dataDir = path.join(__dirname, '..', 'data');
const ordersPath = path.join(dataDir, 'orders.json');
const productsPath = path.join(dataDir, 'products.json');

function readJson(filePath, fallback) {
    try {
        if (!fs.existsSync(filePath)) return fallback;
        const raw = fs.readFileSync(filePath, 'utf8');
        return JSON.parse(raw);
    } catch (err) {
        return fallback;
    }
}

function writeJson(filePath, data) {
    try {
        fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
    } catch (err) {
        console.warn('Gagal menulis file JSON (mungkin read-only di serverless):', err.message);
    }
}

let memoryOrders = readJson(ordersPath, []);
let memoryProducts = readJson(productsPath, []);

function getOrders() {
    const diskOrders = readJson(ordersPath, null);
    if (Array.isArray(diskOrders) && diskOrders.length > 0) {
        memoryOrders = diskOrders;
    }
    return memoryOrders;
}

function saveOrders(orders) {
    memoryOrders = orders;
    writeJson(ordersPath, orders);
}

function getProducts() {
    const diskProducts = readJson(productsPath, null);
    if (Array.isArray(diskProducts) && diskProducts.length > 0) {
        memoryProducts = diskProducts;
    }
    return memoryProducts;
}

function saveProducts(products) {
    memoryProducts = products;
    writeJson(productsPath, products);
}

function generateOrderCode(existingOrders) {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    const prefix = `MNG-${y}${m}${d}-`;
    const todayCount = existingOrders.filter((o) => String(o.code || '').startsWith(prefix)).length + 1;
    return `${prefix}${String(todayCount).padStart(3, '0')}`;
}

function defaultPaymentStatus(paymentMethod) {
    const lower = String(paymentMethod || '').toLowerCase();
    if (lower.includes('cod') || lower.includes('tempat')) {
        return 'Bayar Saat Terima';
    }
    return 'Menunggu Pembayaran / Verifikasi';
}

// Produk
app.get('/api/products', (req, res) => {
    res.json(getProducts());
});

app.post('/api/products', (req, res) => {
    const { name, category, badge, price, description, image, variants } = req.body || {};
    if (!name || !price) {
        return res.status(400).json({ message: 'Nama dan harga produk wajib diisi.' });
    }
    const products = getProducts();
    const slug = String(name)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');
    const newProduct = {
        id: `${slug}-${Date.now().toString().slice(-4)}`,
        name: String(name).trim(),
        category: category || 'Manisan Mangga',
        badge: badge || 'Segar',
        price: Number(price),
        rating: '4.9',
        sold: '0 terjual',
        image: image || '/images/mangga-segar.jpg',
        description: description || 'Produk mangga pilihan segar.',
        variants: Array.isArray(variants) && variants.length
            ? variants
            : ['Original', 'Pedas']
    };
    products.push(newProduct);
    saveProducts(products);
    res.status(201).json(newProduct);
});

app.patch('/api/products/:id', (req, res) => {
    const products = getProducts();
    const idx = products.findIndex((p) => p.id === req.params.id);
    if (idx === -1) {
        return res.status(404).json({ message: 'Produk tidak ditemukan.' });
    }
    products[idx] = {
        ...products[idx],
        ...req.body,
        price: req.body.price !== undefined ? Number(req.body.price) : products[idx].price
    };
    saveProducts(products);
    res.json(products[idx]);
});

app.delete('/api/products/:id', (req, res) => {
    const products = getProducts();
    const filtered = products.filter((p) => p.id !== req.params.id);
    if (filtered.length === products.length) {
        return res.status(404).json({ message: 'Produk tidak ditemukan.' });
    }
    saveProducts(filtered);
    res.json({ message: 'Produk dihapus.' });
});

// Pesanan & Pelacakan (semua metode bayar: QRIS, Transfer Bank, COD)
app.get('/api/orders', (req, res) => {
    res.json(getOrders());
});

app.get('/api/orders/:code', (req, res) => {
    const target = String(req.params.code || '').trim().toUpperCase();
    const orders = getOrders();
    const found = orders.find((o) => String(o.code || '').toUpperCase() === target);
    if (!found) {
        return res.status(404).json({ message: 'Kode pesanan tidak ditemukan.' });
    }
    res.json(found);
});

app.post('/api/orders', (req, res) => {
    const { customerName, phone, address, paymentMethod, notes, items } = req.body || {};
    if (!customerName || !phone || !address || !Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ message: 'Lengkapi data penerima dan item pesanan.' });
    }

    const orders = getOrders();
    const subtotal = items.reduce((sum, item) => sum + Number(item.price || 0) * Number(item.qty || 1), 0);
    const shipping = subtotal >= 55000 ? 0 : 8000;
    const total = subtotal + shipping;
    const method = paymentMethod || 'QRIS (Dana / OVO / GoPay / ShopeePay)';

    const newOrder = {
        code: generateOrderCode(orders),
        customerName: String(customerName).trim(),
        phone: String(phone).trim(),
        address: String(address).trim(),
        paymentMethod: method,
        paymentStatus: defaultPaymentStatus(method),
        orderStatus: 'Menunggu Konfirmasi',
        notes: String(notes || '').trim(),
        subtotal,
        shipping,
        total,
        createdAt: new Date().toISOString(),
        items: items.map((i) => ({
            name: i.name,
            variant: i.variant || '-',
            qty: Number(i.qty || 1),
            price: Number(i.price || 0)
        }))
    };

    orders.unshift(newOrder);
    saveOrders(orders);
    res.status(201).json(newOrder);
});

app.patch('/api/orders/:code', (req, res) => {
    const target = String(req.params.code || '').trim().toUpperCase();
    const orders = getOrders();
    const idx = orders.findIndex((o) => String(o.code || '').toUpperCase() === target);
    if (idx === -1) {
        return res.status(404).json({ message: 'Pesanan tidak ditemukan.' });
    }

    const { orderStatus, paymentStatus } = req.body || {};
    if (orderStatus) orders[idx].orderStatus = orderStatus;
    if (paymentStatus) orders[idx].paymentStatus = paymentStatus;

    saveOrders(orders);
    res.json(orders[idx]);
});

module.exports = app;