const express = require('express');
const crypto = require('crypto');
const { all, get, run, withTransaction } = require('../db');
const { FREE_SHIPPING_THRESHOLD, STANDARD_SHIPPING_COST } = require('../config');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ALLOWED_PAYMENT_METHODS = new Set(['Card', 'Cash on Delivery', 'PayPal']);

function roundMoney(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function generateOrderNumber() {
  const now = new Date();
  const datePart = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(
    now.getDate()
  ).padStart(2, '0')}`;
  const randomPart = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `VG-${datePart}-${randomPart}`;
}

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// Protect all order routes
router.use(requireAuth);

// POST /api/orders
router.post('/', async (req, res, next) => {
  try {
    const rawItems = Array.isArray(req.body.items) ? req.body.items : [];
    const shipping = req.body.shipping && typeof req.body.shipping === 'object' ? req.body.shipping : {};
    const paymentMethod =
      typeof req.body.paymentMethod === 'string' && ALLOWED_PAYMENT_METHODS.has(req.body.paymentMethod)
        ? req.body.paymentMethod
        : 'Card';

    if (rawItems.length === 0) {
      return res.status(400).json({ error: 'Your cart is empty. Add at least one item before checking out.' });
    }

    // Merge duplicate productIds and validate positive integers
    const itemMap = new Map();
    for (const entry of rawItems) {
      const productId = Number(entry.productId);
      const quantity = Number(entry.quantity);
      if (!Number.isInteger(productId) || productId <= 0) {
        return res.status(400).json({ error: 'One or more items have an invalid product ID.' });
      }
      if (!Number.isInteger(quantity) || quantity <= 0 || quantity > 99) {
        return res.status(400).json({ error: 'Item quantity must be a whole number between 1 and 99.' });
      }
      itemMap.set(productId, (itemMap.get(productId) || 0) + quantity);
    }

    const shippingName = typeof shipping.name === 'string' ? shipping.name.trim() : '';
    const shippingEmail = typeof shipping.email === 'string' ? shipping.email.trim().toLowerCase() : '';
    const shippingAddress = typeof shipping.address === 'string' ? shipping.address.trim() : '';
    const shippingCity = typeof shipping.city === 'string' ? shipping.city.trim() : '';
    const shippingPostal = typeof shipping.postalCode === 'string' ? shipping.postalCode.trim() : '';
    const shippingCountry = typeof shipping.country === 'string' ? shipping.country.trim() : '';

    if (shippingName.length < 2) {
      return res.status(400).json({ error: 'Please provide a recipient full name.' });
    }
    if (!EMAIL_REGEX.test(shippingEmail)) {
      return res.status(400).json({ error: 'Please provide a valid contact email address.' });
    }
    if (shippingAddress.length < 5) {
      return res.status(400).json({ error: 'Please provide a complete street address.' });
    }
    if (shippingCity.length < 2) {
      return res.status(400).json({ error: 'Please provide a city.' });
    }
    if (shippingPostal.length < 3) {
      return res.status(400).json({ error: 'Please provide a valid postal/ZIP code.' });
    }
    if (shippingCountry.length < 2) {
      return res.status(400).json({ error: 'Please provide a country.' });
    }

    const orderResult = await withTransaction(async () => {
      const preparedItems = [];
      let subtotal = 0;

      for (const [productId, quantity] of itemMap.entries()) {
        const product = await get(
          'SELECT id, name, price, stock, image_url FROM products WHERE id = ?',
          [productId]
        );

        if (!product) {
          throw new HttpError(404, `Product #${productId} is no longer available.`);
        }

        if (product.stock < quantity) {
          const message =
            product.stock === 0
              ? `"${product.name}" is currently out of stock.`
              : `Only ${product.stock} left in stock for "${product.name}" (you requested ${quantity}).`;
          throw new HttpError(409, message);
        }

        const updateRes = await run(
          'UPDATE products SET stock = stock - ? WHERE id = ? AND stock >= ?',
          [quantity, product.id, quantity]
        );

        if (updateRes.changes !== 1) {
          throw new HttpError(409, `Insufficient stock for "${product.name}". Please update your cart.`);
        }

        const unitPrice = roundMoney(Number(product.price));
        const lineTotal = roundMoney(unitPrice * quantity);
        subtotal = roundMoney(subtotal + lineTotal);

        preparedItems.push({
          product_id: product.id,
          product_name: product.name,
          product_image: product.image_url,
          unit_price: unitPrice,
          quantity,
          line_total: lineTotal,
        });
      }

      const shippingCost = subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : STANDARD_SHIPPING_COST;
      const total = roundMoney(subtotal + shippingCost);
      const orderNumber = generateOrderNumber();

      const insertOrder = await run(
        `INSERT INTO orders (
           user_id, order_number, status, subtotal, shipping_cost, total,
           shipping_name, shipping_email, shipping_address, shipping_city,
           shipping_postal, shipping_country, payment_method
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          req.user.id,
          orderNumber,
          'Confirmed',
          subtotal,
          shippingCost,
          total,
          shippingName,
          shippingEmail,
          shippingAddress,
          shippingCity,
          shippingPostal,
          shippingCountry,
          paymentMethod,
        ]
      );

      const orderId = insertOrder.lastID;

      for (const item of preparedItems) {
        await run(
          `INSERT INTO order_items (
             order_id, product_id, product_name, product_image, unit_price, quantity, line_total
           ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [
            orderId,
            item.product_id,
            item.product_name,
            item.product_image,
            item.unit_price,
            item.quantity,
            item.line_total,
          ]
        );
      }

      const createdOrder = await get('SELECT * FROM orders WHERE id = ?', [orderId]);
      const createdItems = await all('SELECT * FROM order_items WHERE order_id = ? ORDER BY id ASC', [
        orderId,
      ]);

      return { ...createdOrder, items: createdItems };
    });

    res.status(201).json({
      message: 'Order placed successfully!',
      order: orderResult,
    });
  } catch (err) {
    if (err instanceof HttpError) {
      return res.status(err.status).json({ error: err.message });
    }
    next(err);
  }
});

// GET /api/orders
router.get('/', async (req, res, next) => {
  try {
    const orders = await all(
      `SELECT * FROM orders
       WHERE user_id = ?
       ORDER BY created_at DESC, id DESC`,
      [req.user.id]
    );

    if (orders.length === 0) {
      return res.json({ orders: [] });
    }

    const orderIds = orders.map((o) => o.id);
    const placeholders = orderIds.map(() => '?').join(',');
    const items = await all(
      `SELECT * FROM order_items
       WHERE order_id IN (${placeholders})
       ORDER BY id ASC`,
      orderIds
    );

    const itemsByOrder = new Map();
    for (const item of items) {
      if (!itemsByOrder.has(item.order_id)) {
        itemsByOrder.set(item.order_id, []);
      }
      itemsByOrder.get(item.order_id).push(item);
    }

    const enrichedOrders = orders.map((order) => ({
      ...order,
      items: itemsByOrder.get(order.id) || [],
    }));

    res.json({ orders: enrichedOrders });
  } catch (err) {
    next(err);
  }
});

// GET /api/orders/:id
router.get('/:id', async (req, res, next) => {
  try {
    const orderId = Number(req.params.id);
    if (!Number.isInteger(orderId) || orderId <= 0) {
      return res.status(400).json({ error: 'Invalid order ID.' });
    }

    const order = await get('SELECT * FROM orders WHERE id = ? AND user_id = ?', [
      orderId,
      req.user.id,
    ]);

    if (!order) {
      return res.status(404).json({ error: 'Order not found.' });
    }

    const items = await all('SELECT * FROM order_items WHERE order_id = ? ORDER BY id ASC', [
      order.id,
    ]);

    res.json({ order: { ...order, items } });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
