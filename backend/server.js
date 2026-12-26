require('dotenv').config();

const path = require('path');
const express = require('express');
const cors = require('cors');
const { initDb } = require('./db');
const { PORT, FREE_SHIPPING_THRESHOLD, STANDARD_SHIPPING_COST } = require('./config');

const authRoutes = require('./routes/auth');
const productRoutes = require('./routes/products');
const orderRoutes = require('./routes/orders');

const app = express();

// Middleware
app.use(cors());
app.use(express.json({ limit: '100kb' }));

// Health & store config endpoints
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/config', (req, res) => {
  res.json({
    freeShippingThreshold: FREE_SHIPPING_THRESHOLD,
    standardShippingCost: STANDARD_SHIPPING_COST,
  });
});

// API routes
app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/orders', orderRoutes);

// 404 for unknown API endpoints
app.use('/api', (req, res) => {
  res.status(404).json({ error: `API endpoint not found: ${req.method} ${req.originalUrl}` });
});

// Static frontend files
const publicDir = path.resolve(__dirname, '..', 'public');
app.use(express.static(publicDir));

// Central error handler
app.use((err, req, res, _next) => {
  console.error('Server error:', err);
  const status = err.status || 500;
  res.status(status).json({
    error: status >= 500 ? 'An unexpected server error occurred. Please try again.' : err.message,
  });
});

async function startServer() {
  try {
    await initDb();
    app.listen(PORT, () => {
      console.log(`Vero Goods server running at http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
}

startServer();
