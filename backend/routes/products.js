const express = require('express');
const { all, get } = require('../db');

const router = express.Router();

const SORT_MAP = {
  featured: 'featured DESC, id ASC',
  price_asc: 'price ASC, id ASC',
  price_desc: 'price DESC, id ASC',
  rating: 'rating DESC, review_count DESC',
  newest: 'id DESC',
};

// GET /api/products/categories
router.get('/categories', async (req, res, next) => {
  try {
    const rows = await all(
      `SELECT category, COUNT(*) AS count
       FROM products
       GROUP BY category
       ORDER BY category ASC`
    );
    res.json({ categories: rows });
  } catch (err) {
    next(err);
  }
});

// GET /api/products
router.get('/', async (req, res, next) => {
  try {
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const sortKey = typeof req.query.sort === 'string' ? req.query.sort.trim() : 'featured';
    const orderBy = SORT_MAP[sortKey] || SORT_MAP.featured;

    const conditions = [];
    const params = [];

    if (category && category.toLowerCase() !== 'all') {
      conditions.push('LOWER(category) = LOWER(?)');
      params.push(category);
    }

    if (search) {
      const pattern = `%${search}%`;
      conditions.push('(LOWER(name) LIKE LOWER(?) OR LOWER(description) LIKE LOWER(?) OR LOWER(category) LIKE LOWER(?))');
      params.push(pattern, pattern, pattern);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const products = await all(
      `SELECT id, name, description, category, price, stock, image_url, rating, review_count, featured, created_at
       FROM products
       ${whereClause}
       ORDER BY ${orderBy}`,
      params
    );

    res.json({ products, count: products.length });
  } catch (err) {
    next(err);
  }
});

// GET /api/products/:id
router.get('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid product ID.' });
    }

    const product = await get(
      `SELECT id, name, description, category, price, stock, image_url, rating, review_count, featured, created_at
       FROM products
       WHERE id = ?`,
      [id]
    );

    if (!product) {
      return res.status(404).json({ error: 'Product not found.' });
    }

    const related = await all(
      `SELECT id, name, description, category, price, stock, image_url, rating, review_count, featured
       FROM products
       WHERE category = ? AND id != ?
       ORDER BY featured DESC, rating DESC
       LIMIT 4`,
      [product.category, product.id]
    );

    res.json({ product, related });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
