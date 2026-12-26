# Vero Goods — Full-Stack E-commerce Store

A complete, modern, responsive full-stack e-commerce web application built with **HTML, CSS, and vanilla JavaScript** on the frontend, and **Node.js, Express.js, and SQLite** on the backend.

## Features

- **Curated Product Catalog (`index.html`)**
  - Responsive product grid with 10 automatically seeded sample products across `Audio`, `Wearables`, `Workspace`, and `Home & Carry`.
  - Live debounced search bar, category filter buttons with live counts, and sort options (Featured, Price, Top Rated, Newest).
- **Product Details (`product.html`)**
  - Full description, ratings, real-time stock status indicator, quantity stepper, Add to Cart, Buy Now, and related products.
- **Shopping Cart (`cart.html`)**
  - Add, update quantities (bounded by live stock), and remove items persisted in `localStorage`.
  - Dynamic subtotal, free-shipping progress bar ($100 threshold), shipping cost, and total calculation.
- **Authentication (`login.html`)**
  - User registration and sign-in powered by `bcryptjs` password hashing and JSON Web Tokens (`JWT`).
  - Accessible form validation with inline feedback and safe redirect back to checkout or order history.
- **Protected Checkout (`checkout.html`)**
  - Requires authentication. Submits orders to the Express backend where prices, shipping, and stock are verified authoritatively inside a serialized SQLite transaction (`BEGIN IMMEDIATE ... COMMIT`).
  - Deducts product stock atomically, clears the cart, and displays a full order confirmation receipt.
- **Order History (`orders.html`)**
  - Logged-in users can view all past orders with order number, status badge, date, itemized products, shipping details, payment method, and totals.
- **Accessible Toast Notifications & Responsive Design**
  - Clean design system driven by CSS variables, mobile navigation drawer, keyboard focus states, skeleton loaders, graceful image fallbacks, and accessible `popover="manual"` toast notifications (with live-region fallback).

## Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | HTML5, CSS3 (CSS Variables, Grid/Flexbox), Vanilla JavaScript |
| Backend | Node.js, Express.js |
| Database | SQLite (`sqlite3`) with automatic schema creation & seeding |
| Auth & Security | `bcryptjs`, `jsonwebtoken` (JWT), server-side validation & atomic transactions |

## Project Structure

```text
CodeAlpha_Ecommerce/
├── .env.example
├── .gitignore
├── package.json
├── README.md
├── backend/
│   ├── config.js              # Environment config & shipping constants
│   ├── db.js                  # SQLite connection, schema, transactions & product seeding
│   ├── server.js              # Express entry point & static file serving
│   ├── middleware/
│   │   └── auth.js            # JWT Bearer token verification middleware
│   └── routes/
│       ├── auth.js            # /api/auth/register, /login, /me
│       ├── products.js        # /api/products, /categories, /:id
│       └── orders.js          # Protected /api/orders & /:id
└── public/
    ├── index.html             # Home & product listing
    ├── product.html           # Product details
    ├── cart.html              # Shopping cart
    ├── checkout.html          # Protected checkout & order confirmation
    ├── orders.html            # Protected order history
    ├── login.html             # Sign in & registration
    ├── css/
    │   └── styles.css         # Responsive design system & styles
    └── js/
        ├── api.js             # API wrapper, auth/cart state, toasts, shared header/footer
        ├── index.js           # Catalog search, filter, sort & add-to-cart
        ├── product.js         # Product details & quantity controls
        ├── cart.js            # Cart rendering & quantity updates
        ├── checkout.js        # Checkout form validation & submission
        ├── orders.js          # Order history rendering
        └── auth.js            # Login & registration tabs
```

## Database Schema (SQLite)

Tables are created automatically on startup if they do not exist, and 10 sample products are seeded when the `products` table is empty:

- **`users`**: `id`, `name`, `email` (unique), `password_hash`, `created_at`
- **`products`**: `id`, `name`, `description`, `category`, `price`, `stock`, `image_url`, `rating`, `review_count`, `featured`, `created_at`
- **`orders`**: `id`, `user_id`, `order_number` (unique), `status`, `subtotal`, `shipping_cost`, `total`, shipping address fields, `payment_method`, `created_at`
- **`order_items`**: `id`, `order_id`, `product_id`, `product_name`, `product_image`, `unit_price`, `quantity`, `line_total`

## API Endpoints

### Auth
- `POST /api/auth/register` — Create a new user account and return a JWT
- `POST /api/auth/login` — Authenticate user credentials and return a JWT
- `GET /api/auth/me` — Verify the active token and return the current user (Protected)

### Products
- `GET /api/products` — List products (supports `?search=`, `?category=`, `?sort=`)
- `GET /api/products/categories` — List product categories with counts
- `GET /api/products/:id` — Get full product details and related items

### Orders (Protected — requires `Authorization: Bearer <token>`)
- `POST /api/orders` — Validate stock, deduct inventory atomically, create order & order items
- `GET /api/orders` — List all orders belonging to the authenticated user
- `GET /api/orders/:id` — Fetch a single order belonging to the authenticated user

### Utility
- `GET /api/health` — Server health check
- `GET /api/config` — Public store configuration (shipping threshold & rate)

## Getting Started Locally

### Prerequisites
- [Node.js](https://nodejs.org/) v18 or higher (includes `npm`)

### Installation & Setup

1. **Clone the repository**
   ```bash
   git clone https://github.com/Salem-yoseph/CodeAlpha_Ecommerce.git
   cd CodeAlpha_Ecommerce
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Configure environment variables**
   Copy `.env.example` to `.env` and update `JWT_SECRET` with a secure value:
   - macOS/Linux:
     ```bash
     cp .env.example .env
     ```
   - Windows (PowerShell):
     ```powershell
     Copy-Item .env.example .env
     ```

4. **Start the server**
   ```bash
   npm start
   ```
   Or run in watch mode during development:
   ```bash
   npm run dev
   ```

5. **Open the app**
   Visit [http://localhost:3000](http://localhost:3000) in your browser.

   On first startup, the backend automatically creates `backend/ecommerce.sqlite`, initializes all four tables, and seeds 10 sample products.

## License

MIT
