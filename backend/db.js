const path = require('path');
const fs = require('fs');
const sqlite3 = require('sqlite3').verbose();

const dbPath = process.env.DB_PATH
  ? path.resolve(process.env.DB_PATH)
  : path.resolve(__dirname, 'ecommerce.sqlite');

const dbDir = path.dirname(dbPath);
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

const rawDb = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Failed to connect to SQLite database:', err.message);
  }
});

function run(sql, params = []) {
  return new Promise((resolve, reject) => {
    rawDb.run(sql, params, function onRun(err) {
      if (err) return reject(err);
      resolve({ lastID: this.lastID, changes: this.changes });
    });
  });
}

function get(sql, params = []) {
  return new Promise((resolve, reject) => {
    rawDb.get(sql, params, (err, row) => {
      if (err) return reject(err);
      resolve(row);
    });
  });
}

function all(sql, params = []) {
  return new Promise((resolve, reject) => {
    rawDb.all(sql, params, (err, rows) => {
      if (err) return reject(err);
      resolve(rows);
    });
  });
}

function exec(sql) {
  return new Promise((resolve, reject) => {
    rawDb.exec(sql, (err) => {
      if (err) return reject(err);
      resolve();
    });
  });
}

// Serialize transactions so concurrent requests never interleave BEGIN/COMMIT
let txQueue = Promise.resolve();

function withTransaction(fn) {
  const result = txQueue.then(async () => {
    await run('BEGIN IMMEDIATE TRANSACTION');
    try {
      const value = await fn();
      await run('COMMIT');
      return value;
    } catch (err) {
      try {
        await run('ROLLBACK');
      } catch (rollbackErr) {
        console.error('Transaction rollback error:', rollbackErr.message);
      }
      throw err;
    }
  });
  txQueue = result.catch(() => {});
  return result;
}

const SEED_PRODUCTS = [
  {
    name: 'AeroStudio Wireless Headphones',
    description:
      'Engineered with adaptive active noise cancellation, 40mm custom-tuned neodymium drivers, and memory-foam protein leather earcups. Delivers up to 38 hours of rich, balanced studio sound with multipoint Bluetooth 5.3 connectivity and fast USB-C charging.',
    category: 'Audio',
    price: 189.0,
    stock: 18,
    image_url:
      'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=900&q=80',
    rating: 4.9,
    review_count: 142,
    featured: 1,
  },
  {
    name: 'PulsePods Pro Earbuds',
    description:
      'Compact true wireless earbuds built for crisp calls and immersive everyday listening. Features IPX5 sweat resistance, transparency mode, ergonomic silicone tips in three sizes, and a pocketable Qi wireless charging case totaling 30 hours of playback.',
    category: 'Audio',
    price: 129.0,
    stock: 25,
    image_url:
      'https://images.unsplash.com/photo-1590658268037-6bf12165a8df?auto=format&fit=crop&w=900&q=80',
    rating: 4.7,
    review_count: 98,
    featured: 1,
  },
  {
    name: 'EchoMini Bluetooth Speaker',
    description:
      'Portable acoustic power wrapped in woven water-resistant fabric. A dual passive radiator system produces deep bass and 360-degree room-filling audio, while the 16-hour battery keeps playlists running from desk sessions to weekend trips.',
    category: 'Audio',
    price: 79.0,
    stock: 32,
    image_url:
      'https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?auto=format&fit=crop&w=900&q=80',
    rating: 4.6,
    review_count: 64,
    featured: 0,
  },
  {
    name: 'ChronoOne Minimal Watch',
    description:
      'A refined everyday timepiece featuring a brushed 316L stainless-steel case, scratch-resistant sapphire crystal glass, and reliable Japanese quartz movement. Paired with a quick-release supple leather strap rated for 5 ATM water resistance.',
    category: 'Wearables',
    price: 149.0,
    stock: 14,
    image_url:
      'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=900&q=80',
    rating: 4.8,
    review_count: 87,
    featured: 1,
  },
  {
    name: 'Stride S4 Smart Watch',
    description:
      'Stay connected and track every workout with an always-on OLED display, dual-band GPS, continuous heart-rate and sleep monitoring, and smart notifications. Lightweight anodized aluminum body delivers up to 7 days of battery life per charge.',
    category: 'Wearables',
    price: 229.0,
    stock: 9,
    image_url:
      'https://images.unsplash.com/photo-1579586337278-3befd40fd17a?auto=format&fit=crop&w=900&q=80',
    rating: 4.7,
    review_count: 115,
    featured: 0,
  },
  {
    name: 'TactileKey 75 Mechanical Keyboard',
    description:
      'Hot-swappable 75% compact mechanical keyboard crafted on a gasket-mounted aluminum frame for a quiet, cushioned typing feel. Includes lubricated tactile switches, dye-sub PBT keycaps, warm white backlighting, and tri-mode wireless support.',
    category: 'Workspace',
    price: 119.0,
    stock: 16,
    image_url:
      'https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&w=900&q=80',
    rating: 4.9,
    review_count: 204,
    featured: 1,
  },
  {
    name: 'PrecisionFlow Ergonomic Mouse',
    description:
      'Sculpted for all-day comfort with a high-precision 8,000 DPI optical sensor that tracks smoothly on glass and wood alike. Features silent clicks, a magnetic smart-scroll wheel, and seamless switching between up to three paired devices.',
    category: 'Workspace',
    price: 59.0,
    stock: 40,
    image_url:
      'https://images.unsplash.com/photo-1527864550417-7fd91fc51a46?auto=format&fit=crop&w=900&q=80',
    rating: 4.8,
    review_count: 131,
    featured: 0,
  },
  {
    name: 'ArcGlow Architect Desk Lamp',
    description:
      'Minimalist matte-finished task lamp offering flicker-free LED illumination with five color temperatures (2700K to 6000K) and stepless dimming. Adjustable dual-hinge arm keeps light focused exactly where you work, read, or sketch.',
    category: 'Home & Carry',
    price: 64.0,
    stock: 22,
    image_url:
      'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=900&q=80',
    rating: 4.6,
    review_count: 53,
    featured: 0,
  },
  {
    name: 'Nomad 24L Everyday Backpack',
    description:
      'Weatherproof recycled ballistic nylon pack engineered for effortless commuting and weekend carry. Features a suspended 16-inch laptop compartment, quick-access passport pocket, luggage pass-through strap, and breathable contoured back panels.',
    category: 'Home & Carry',
    price: 95.0,
    stock: 11,
    image_url:
      'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=900&q=80',
    rating: 4.8,
    review_count: 79,
    featured: 1,
  },
  {
    name: 'Atelier Matte Ceramic Mug',
    description:
      'Wheel-thrown feel with modern proportions. Holds 12 oz of coffee or tea with thick insulating stoneware walls, a comfortable balanced handle, and a smooth satin-matte glaze that is both dishwasher and microwave safe.',
    category: 'Home & Carry',
    price: 24.0,
    stock: 50,
    image_url:
      'https://images.unsplash.com/photo-1514228742587-6b1558fcca3d?auto=format&fit=crop&w=900&q=80',
    rating: 4.5,
    review_count: 46,
    featured: 0,
  },
];

async function initDb() {
  await exec('PRAGMA foreign_keys = ON;');
  await exec('PRAGMA journal_mode = WAL;');

  await exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      description TEXT NOT NULL,
      category TEXT NOT NULL,
      price REAL NOT NULL,
      stock INTEGER NOT NULL DEFAULT 0,
      image_url TEXT NOT NULL,
      rating REAL DEFAULT 4.5,
      review_count INTEGER DEFAULT 0,
      featured INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      order_number TEXT NOT NULL UNIQUE,
      status TEXT NOT NULL DEFAULT 'Confirmed',
      subtotal REAL NOT NULL,
      shipping_cost REAL NOT NULL,
      total REAL NOT NULL,
      shipping_name TEXT NOT NULL,
      shipping_email TEXT NOT NULL,
      shipping_address TEXT NOT NULL,
      shipping_city TEXT NOT NULL,
      shipping_postal TEXT NOT NULL,
      shipping_country TEXT NOT NULL,
      payment_method TEXT NOT NULL DEFAULT 'Card',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL,
      product_name TEXT NOT NULL,
      product_image TEXT NOT NULL,
      unit_price REAL NOT NULL,
      quantity INTEGER NOT NULL,
      line_total REAL NOT NULL,
      FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
      FOREIGN KEY (product_id) REFERENCES products(id)
    );

    CREATE INDEX IF NOT EXISTS idx_products_category ON products(category);
    CREATE INDEX IF NOT EXISTS idx_orders_user_id ON orders(user_id);
    CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON order_items(order_id);
  `);

  const row = await get('SELECT COUNT(*) AS count FROM products');
  if (!row || row.count === 0) {
    await withTransaction(async () => {
      for (const product of SEED_PRODUCTS) {
        await run(
          `INSERT INTO products (name, description, category, price, stock, image_url, rating, review_count, featured)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            product.name,
            product.description,
            product.category,
            product.price,
            product.stock,
            product.image_url,
            product.rating,
            product.review_count,
            product.featured,
          ]
        );
      }
    });
    console.log(`Seeded ${SEED_PRODUCTS.length} sample products into SQLite.`);
  }
}

module.exports = {
  dbPath,
  rawDb,
  run,
  get,
  all,
  exec,
  withTransaction,
  initDb,
};
