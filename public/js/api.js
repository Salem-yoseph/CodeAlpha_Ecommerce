(() => {
  const TOKEN_KEY = 'vero_auth_token';
  const USER_KEY = 'vero_auth_user';
  const CART_KEY = 'vero_cart_items';
  const FREE_SHIPPING_THRESHOLD = 100;
  const STANDARD_SHIPPING_COST = 9.99;

  const FALLBACK_IMAGE =
    'data:image/svg+xml;charset=UTF-8,' +
    encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 800 600">
        <rect width="800" height="600" fill="#f2f0eb"/>
        <circle cx="400" cy="270" r="56" fill="#e6e4de"/>
        <rect x="290" y="355" width="220" height="18" rx="9" fill="#d4d1c9"/>
        <text x="400" y="425" font-family="sans-serif" font-size="22" fill="#66645e" text-anchor="middle">Vero Goods</text>
      </svg>`
    );

  // Format USD currency cleanly
  function formatPrice(value) {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(Number(value) || 0);
  }

  function formatDate(isoString) {
    const normalized = isoString && !isoString.includes('T') ? `${isoString.replace(' ', 'T')}Z` : isoString;
    const date = new Date(normalized);
    if (Number.isNaN(date.getTime())) return isoString || '';
    return new Intl.DateTimeFormat('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(date);
  }

  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // Safe image error handler
  function attachImageFallback(img) {
    if (!img || img.dataset.fallbackBound) return;
    img.dataset.fallbackBound = '1';
    img.addEventListener('error', () => {
      img.src = FALLBACK_IMAGE;
    });
  }

  // ===========================
  // Auth helpers
  // ===========================
  function getToken() {
    try {
      return localStorage.getItem(TOKEN_KEY) || '';
    } catch {
      return '';
    }
  }

  function getUser() {
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function setAuth(token, user) {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
    renderHeader();
  }

  function clearAuth() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    renderHeader();
  }

  function isAuthenticated() {
    return Boolean(getToken() && getUser());
  }

  // API request wrapper
  async function apiFetch(endpoint, options = {}) {
    const headers = {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    };
    const token = getToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const response = await fetch(endpoint, {
      ...options,
      headers,
    });

    let data = {};
    const contentType = response.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      data = await response.json();
    }

    if (!response.ok) {
      const error = new Error(data.error || `Request failed (${response.status})`);
      error.status = response.status;
      error.data = data;
      if (response.status === 401 && token && !endpoint.startsWith('/api/auth/login')) {
        clearAuth();
      }
      throw error;
    }

    return data;
  }

  async function verifySession() {
    if (!getToken()) return null;
    try {
      const data = await apiFetch('/api/auth/me');
      if (data.user) {
        localStorage.setItem(USER_KEY, JSON.stringify(data.user));
        renderHeader();
        return data.user;
      }
    } catch {
      clearAuth();
    }
    return null;
  }

  // ===========================
  // Cart helpers (localStorage)
  // ===========================
  function getCart() {
    try {
      const raw = localStorage.getItem(CART_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function saveCart(items) {
    localStorage.setItem(CART_KEY, JSON.stringify(items));
    updateCartBadge(true);
    window.dispatchEvent(new CustomEvent('vero:cart-updated', { detail: { items } }));
  }

  function getCartCount() {
    return getCart().reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);
  }

  function getCartTotals(items = getCart()) {
    const subtotal =
      Math.round(
        (items.reduce((sum, item) => sum + Number(item.price) * Number(item.quantity), 0) +
          Number.EPSILON) *
          100
      ) / 100;
    const shipping =
      items.length === 0 ? 0 : subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : STANDARD_SHIPPING_COST;
    const total = Math.round((subtotal + shipping + Number.EPSILON) * 100) / 100;
    const remainingForFreeShipping = Math.max(
      0,
      Math.round((FREE_SHIPPING_THRESHOLD - subtotal + Number.EPSILON) * 100) / 100
    );
    return {
      subtotal,
      shipping,
      total,
      remainingForFreeShipping,
      freeShippingThreshold: FREE_SHIPPING_THRESHOLD,
    };
  }

  function addToCart(product, qty = 1) {
    const quantity = Math.max(1, Math.floor(Number(qty) || 1));
    const maxStock = Number(product.stock) || 0;
    if (maxStock <= 0) {
      showToast(`"${product.name}" is currently out of stock.`, 'error');
      return false;
    }

    const items = getCart();
    const existing = items.find((item) => item.id === product.id);
    if (existing) {
      const nextQty = existing.quantity + quantity;
      if (nextQty > maxStock) {
        existing.quantity = maxStock;
        existing.stock = maxStock;
        saveCart(items);
        showToast(`Maximum available stock (${maxStock}) added for ${product.name}.`, 'info');
        return true;
      }
      existing.quantity = nextQty;
      existing.stock = maxStock;
      existing.price = Number(product.price);
    } else {
      items.push({
        id: product.id,
        name: product.name,
        price: Number(product.price),
        image_url: product.image_url,
        category: product.category,
        stock: maxStock,
        quantity: Math.min(quantity, maxStock),
      });
    }

    saveCart(items);
    showToast(`Added ${quantity} × ${product.name} to your cart.`, 'success');
    return true;
  }

  function updateCartItemQty(productId, qty) {
    const items = getCart();
    const item = items.find((entry) => entry.id === productId);
    if (!item) return;

    const nextQty = Math.floor(Number(qty) || 0);
    if (nextQty <= 0) {
      removeFromCart(productId);
      return;
    }

    if (item.stock && nextQty > item.stock) {
      item.quantity = item.stock;
      saveCart(items);
      showToast(`Only ${item.stock} available for ${item.name}.`, 'info');
      return;
    }

    item.quantity = Math.min(nextQty, 99);
    saveCart(items);
  }

  function removeFromCart(productId) {
    const items = getCart();
    const target = items.find((entry) => entry.id === productId);
    const updated = items.filter((entry) => entry.id !== productId);
    saveCart(updated);
    if (target) {
      showToast(`Removed ${target.name} from your cart.`, 'info');
    }
  }

  function clearCart() {
    saveCart([]);
  }

  function updateCartBadge(animate = false) {
    const count = getCartCount();
    document.querySelectorAll('.js-cart-count').forEach((badge) => {
      badge.textContent = String(count);
      if (animate) {
        badge.classList.remove('bump');
        void badge.offsetWidth;
        badge.classList.add('bump');
      }
    });
  }

  // ===========================
  // Accessible Toast Notifications
  // ===========================
  const activeToasts = [];

  function ensureToastRegion() {
    let region = document.getElementById('toast-region');
    if (!region) {
      region = document.createElement('div');
      region.id = 'toast-region';
      region.className = 'toast-region';
      region.setAttribute('role', 'region');
      region.setAttribute('aria-label', 'Notifications');
      document.body.appendChild(region);
    }

    let liveRegion = document.getElementById('toast-live-region');
    if (!liveRegion) {
      liveRegion = document.createElement('div');
      liveRegion.id = 'toast-live-region';
      liveRegion.className = 'sr-only';
      liveRegion.setAttribute('aria-live', 'polite');
      document.body.appendChild(liveRegion);
    }

    return { region, liveRegion };
  }

  function repositionPopovers() {
    let offset = 18;
    for (let i = activeToasts.length - 1; i >= 0; i -= 1) {
      const el = activeToasts[i];
      if (el.hasAttribute('popover')) {
        el.style.bottom = `${offset}px`;
        offset += (el.offsetHeight || 56) + 10;
      }
    }
  }

  function showToast(message, type = 'info', duration = 3800) {
    const { region, liveRegion } = ensureToastRegion();
    const supportsPopover = Object.hasOwn(HTMLElement.prototype, 'popover');

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    if (supportsPopover) {
      toast.setAttribute('popover', 'manual');
    }

    const icon = type === 'success' ? '✓' : type === 'error' ? '!' : 'i';
    toast.innerHTML = `
      <div class="toast-content">
        <span aria-hidden="true" style="font-weight:800;">${icon}</span>
        <span>${escapeHtml(message)}</span>
      </div>
      <button type="button" class="toast-close" aria-label="Dismiss notification">&times;</button>
    `;

    region.appendChild(toast);
    activeToasts.push(toast);

    const dismiss = () => {
      if (!toast.isConnected) return;
      const idx = activeToasts.indexOf(toast);
      if (idx !== -1) activeToasts.splice(idx, 1);

      if (supportsPopover && toast.matches(':popover-open')) {
        try {
          toast.hidePopover();
        } catch {
          // ignore
        }
      } else {
        toast.classList.remove('is-visible');
      }

      setTimeout(() => {
        toast.remove();
        repositionPopovers();
      }, 220);
      repositionPopovers();
    };

    toast.querySelector('.toast-close').addEventListener('click', dismiss);

    if (supportsPopover) {
      try {
        toast.showPopover();
      } catch {
        toast.classList.add('is-visible');
      }
    } else {
      requestAnimationFrame(() => toast.classList.add('is-visible'));
    }

    repositionPopovers();

    // Screen reader announcement via ariaNotify when supported, plus live region fallback
    if (typeof document.ariaNotify === 'function') {
      try {
        document.ariaNotify(message);
      } catch {
        liveRegion.textContent = message;
      }
    } else {
      liveRegion.textContent = '';
      setTimeout(() => {
        liveRegion.textContent = message;
      }, 30);
    }

    // Auto-dismiss, pausing when hovered or focused inside
    let timerId;
    const startTimer = () => {
      clearTimeout(timerId);
      timerId = setTimeout(dismiss, duration);
    };
    const pauseTimer = () => clearTimeout(timerId);

    toast.addEventListener('mouseenter', pauseTimer);
    toast.addEventListener('mouseleave', startTimer);
    toast.addEventListener('focusin', pauseTimer);
    toast.addEventListener('focusout', startTimer);
    startTimer();
  }

  // ===========================
  // Form Validation Helpers
  // ===========================
  function setupAccessibleValidation(form) {
    if (!form) return;
    const inputs = form.querySelectorAll('input, select, textarea');

    const syncAria = (field) => {
      const errId = field.dataset.error;
      const described = (field.getAttribute('aria-describedby') || '')
        .split(/\s+/)
        .filter((id) => id && id !== errId);

      if (!field.checkValidity()) {
        field.setAttribute('aria-invalid', 'true');
        if (errId) described.push(errId);
      } else {
        field.removeAttribute('aria-invalid');
      }

      if (described.length > 0) {
        field.setAttribute('aria-describedby', described.join(' '));
      } else {
        field.removeAttribute('aria-describedby');
      }
    };

    inputs.forEach((field) => {
      field.addEventListener('blur', () => {
        if (field.value.length > 0 || form.classList.contains('was-validated')) {
          syncAria(field);
        }
      });
      field.addEventListener('input', () => {
        if (field.getAttribute('aria-invalid') === 'true') {
          syncAria(field);
        }
      });
    });

    form.addEventListener('invalid', (e) => {
      form.classList.add('was-validated');
      if (e.target && typeof e.target.checkValidity === 'function') {
        syncAria(e.target);
      }
    }, true);
  }

  // ===========================
  // Shared Header & Footer
  // ===========================
  function renderHeader() {
    const mount = document.getElementById('site-header');
    if (!mount) return;

    const page = document.body.dataset.page || '';
    const user = getUser();
    const loggedIn = isAuthenticated();
    const count = getCartCount();
    const initial = user?.name ? user.name.trim().charAt(0).toUpperCase() : 'U';

    const authDesktop = loggedIn
      ? `
        <a href="orders.html" class="user-pill" title="Signed in as ${escapeHtml(user.email)}">
          <span class="user-avatar" aria-hidden="true">${escapeHtml(initial)}</span>
          <span>${escapeHtml(user.name.split(' ')[0])}</span>
        </a>
        <button type="button" class="btn btn-ghost btn-sm js-logout">Log out</button>
      `
      : `
        <a href="login.html" class="btn btn-ghost btn-sm ${page === 'login' ? 'active' : ''}">Sign in</a>
        <a href="login.html?tab=register" class="btn btn-primary btn-sm">Create account</a>
      `;

    const authMobile = loggedIn
      ? `
        <a href="orders.html" class="${page === 'orders' ? 'active' : ''}">My Orders (${escapeHtml(user.name.split(' ')[0])})</a>
        <button type="button" class="js-logout" style="color: var(--error);">Log out</button>
      `
      : `
        <a href="login.html" class="${page === 'login' ? 'active' : ''}">Sign in</a>
        <a href="login.html?tab=register">Create account</a>
      `;

    mount.innerHTML = `
      <a href="#main-content" class="skip-link">Skip to main content</a>
      <div class="announcement-bar">
        Complimentary express shipping on orders over <strong>$100</strong> &middot; 30-day hassle-free returns
      </div>
      <header class="site-header">
        <div class="container header-inner">
          <a href="index.html" class="brand" aria-label="Vero Goods home">
            <span class="brand-mark" aria-hidden="true">V</span>
            <span>Vero Goods</span>
          </a>

          <nav class="nav-links" aria-label="Primary navigation">
            <a href="index.html" class="nav-link ${page === 'home' ? 'active' : ''}">Shop</a>
            <a href="index.html#catalog" class="nav-link">Categories</a>
            <a href="orders.html" class="nav-link ${page === 'orders' ? 'active' : ''}">Orders</a>
          </nav>

          <div class="header-actions">
            <div class="header-auth-desktop">
              ${authDesktop}
            </div>
            <a href="cart.html" class="cart-btn" aria-label="Shopping cart, ${count} items">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <circle cx="9" cy="21" r="1"></circle>
                <circle cx="20" cy="21" r="1"></circle>
                <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"></path>
              </svg>
              <span>Cart</span>
              <span class="cart-badge js-cart-count">${count}</span>
            </a>
            <button type="button" class="mobile-menu-btn" aria-label="Toggle menu" aria-expanded="false" aria-controls="mobile-nav">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
                <line x1="3" y1="6" x2="21" y2="6"></line>
                <line x1="3" y1="12" x2="21" y2="12"></line>
                <line x1="3" y1="18" x2="21" y2="18"></line>
              </svg>
            </button>
          </div>
        </div>
        <nav id="mobile-nav" class="mobile-nav" aria-label="Mobile navigation">
          <a href="index.html" class="${page === 'home' ? 'active' : ''}">Shop</a>
          <a href="cart.html" class="${page === 'cart' ? 'active' : ''}">Cart (${count})</a>
          <a href="checkout.html" class="${page === 'checkout' ? 'active' : ''}">Checkout</a>
          ${authMobile}
        </nav>
      </header>
    `;

    // Logout handlers
    mount.querySelectorAll('.js-logout').forEach((btn) => {
      btn.addEventListener('click', () => {
        clearAuth();
        showToast('You have been signed out.', 'info');
        if (page === 'orders' || page === 'checkout') {
          setTimeout(() => {
            window.location.href = 'index.html';
          }, 300);
        }
      });
    });

    // Mobile drawer toggle
    const toggleBtn = mount.querySelector('.mobile-menu-btn');
    const mobileNav = mount.querySelector('#mobile-nav');
    if (toggleBtn && mobileNav) {
      toggleBtn.addEventListener('click', () => {
        const isOpen = mobileNav.classList.toggle('open');
        toggleBtn.setAttribute('aria-expanded', String(isOpen));
      });
    }
  }

  function renderFooter() {
    const mount = document.getElementById('site-footer');
    if (!mount) return;
    mount.innerHTML = `
      <footer class="site-footer">
        <div class="container">
          <div class="footer-grid">
            <div>
              <a href="index.html" class="brand" style="margin-bottom:0.75rem;">
                <span class="brand-mark" aria-hidden="true">V</span>
                <span>Vero Goods</span>
              </a>
              <p style="margin:0;color:var(--ink-muted);font-size:0.9rem;max-width:34ch;">
                Thoughtfully designed everyday essentials for focused desks, effortless travel, and calm living spaces.
              </p>
            </div>
            <div class="footer-col">
              <h4>Shop</h4>
              <ul>
                <li><a href="index.html#catalog">All Products</a></li>
                <li><a href="index.html?category=Audio#catalog">Audio</a></li>
                <li><a href="index.html?category=Wearables#catalog">Wearables</a></li>
                <li><a href="index.html?category=Workspace#catalog">Workspace</a></li>
              </ul>
            </div>
            <div class="footer-col">
              <h4>Account</h4>
              <ul>
                <li><a href="login.html">Sign In</a></li>
                <li><a href="login.html?tab=register">Create Account</a></li>
                <li><a href="orders.html">Order History</a></li>
                <li><a href="cart.html">Shopping Cart</a></li>
              </ul>
            </div>
            <div class="footer-col">
              <h4>Store Policy</h4>
              <ul>
                <li>Free shipping over $100</li>
                <li>30-day easy returns</li>
                <li>2-year product warranty</li>
                <li>Secure JWT checkout</li>
              </ul>
            </div>
          </div>
          <div class="footer-bottom">
            <span>&copy; ${new Date().getFullYear()} Vero Goods. Built with Express, SQLite &amp; Vanilla JS.</span>
            <span>CodeAlpha Full-Stack E-commerce</span>
          </div>
        </div>
      </footer>
    `;
  }

  // Initialize shared chrome
  document.addEventListener('DOMContentLoaded', () => {
    renderHeader();
    renderFooter();
    ensureToastRegion();
    if (getToken()) {
      verifySession();
    }
  });

  window.addEventListener('storage', (event) => {
    if (event.key === CART_KEY) {
      updateCartBadge(false);
    }
    if (event.key === TOKEN_KEY || event.key === USER_KEY) {
      renderHeader();
    }
  });

  window.Vero = {
    FALLBACK_IMAGE,
    FREE_SHIPPING_THRESHOLD,
    STANDARD_SHIPPING_COST,
    formatPrice,
    formatDate,
    escapeHtml,
    attachImageFallback,
    getToken,
    getUser,
    setAuth,
    clearAuth,
    isAuthenticated,
    apiFetch,
    verifySession,
    getCart,
    getCartCount,
    getCartTotals,
    addToCart,
    updateCartItemQty,
    removeFromCart,
    clearCart,
    showToast,
    setupAccessibleValidation,
    renderHeader,
  };
})();
