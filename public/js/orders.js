(() => {
  const { isAuthenticated, apiFetch, formatPrice, formatDate, escapeHtml, attachImageFallback } =
    window.Vero;

  const rootEl = document.getElementById('orders-root');

  function renderAuthRequired() {
    rootEl.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon" aria-hidden="true">🔒</div>
        <h2>Sign in to view your orders</h2>
        <p>Your order history is private. Sign in to track purchases and view itemized receipts.</p>
        <div style="display:flex;gap:0.75rem;justify-content:center;flex-wrap:wrap;">
          <a href="login.html?next=orders.html" class="btn btn-primary btn-lg">Sign In</a>
          <a href="login.html?tab=register&next=orders.html" class="btn btn-secondary btn-lg">Create Account</a>
        </div>
      </div>
    `;
  }

  function statusBadgeClass(status) {
    const normalized = String(status || '').toLowerCase();
    if (normalized === 'delivered' || normalized === 'confirmed') return 'badge-success';
    if (normalized === 'cancelled') return 'badge-out';
    if (normalized === 'shipped') return 'badge-info';
    return 'badge-low';
  }

  function renderOrders(orders) {
    if (!orders || orders.length === 0) {
      rootEl.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon" aria-hidden="true">📦</div>
          <h2>No orders yet</h2>
          <p>When you place an order, it will appear here with full item details and status updates.</p>
          <a href="index.html#catalog" class="btn btn-primary btn-lg">Explore Products</a>
        </div>
      `;
      return;
    }

    rootEl.innerHTML = `
      <div class="orders-list">
        ${orders
          .map(
            (order) => `
            <article class="order-card">
              <div class="order-header">
                <div class="order-meta-grid">
                  <div>
                    <span class="order-meta-label">Order</span>
                    <span class="order-meta-val">${escapeHtml(order.order_number)}</span>
                  </div>
                  <div>
                    <span class="order-meta-label">Placed</span>
                    <span class="order-meta-val">${escapeHtml(formatDate(order.created_at))}</span>
                  </div>
                  <div>
                    <span class="order-meta-label">Total</span>
                    <span class="order-meta-val">${formatPrice(order.total)}</span>
                  </div>
                </div>
                <span class="badge ${statusBadgeClass(order.status)}">${escapeHtml(order.status)}</span>
              </div>

              <div class="order-body">
                ${(order.items || [])
                  .map(
                    (item) => `
                    <div class="order-item-row">
                      <a href="product.html?id=${item.product_id}">
                        <img src="${escapeHtml(item.product_image)}" alt="${escapeHtml(item.product_name)}" />
                      </a>
                      <div>
                        <a href="product.html?id=${item.product_id}" style="font-weight:700;font-size:0.95rem;">
                          ${escapeHtml(item.product_name)}
                        </a>
                        <div style="font-size:0.83rem;color:var(--ink-muted);">
                          Qty ${item.quantity} &times; ${formatPrice(item.unit_price)}
                        </div>
                      </div>
                      <strong style="font-variant-numeric:tabular-nums;">${formatPrice(item.line_total)}</strong>
                    </div>`
                  )
                  .join('')}
              </div>

              <div class="order-footer">
                <span>
                  Ship to: <strong style="color:var(--ink-secondary);">${escapeHtml(order.shipping_name)}</strong>,
                  ${escapeHtml(order.shipping_city)}, ${escapeHtml(order.shipping_country)}
                </span>
                <span>
                  Payment: <strong style="color:var(--ink-secondary);">${escapeHtml(order.payment_method)}</strong>
                  &middot; Shipping: <strong style="color:var(--ink-secondary);">${Number(order.shipping_cost) === 0 ? 'Free' : formatPrice(order.shipping_cost)}</strong>
                </span>
              </div>
            </article>`
          )
          .join('')}
      </div>
    `;

    rootEl.querySelectorAll('img').forEach(attachImageFallback);
  }

  async function init() {
    if (!isAuthenticated()) {
      renderAuthRequired();
      return;
    }

    rootEl.innerHTML = `
      <div class="orders-list" aria-hidden="true">
        <div class="skeleton" style="height:170px;border-radius:var(--radius-lg);"></div>
        <div class="skeleton" style="height:170px;border-radius:var(--radius-lg);"></div>
      </div>
    `;

    try {
      const data = await apiFetch('/api/orders');
      renderOrders(data.orders || []);
    } catch (err) {
      if (err.status === 401) {
        renderAuthRequired();
        return;
      }
      rootEl.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon" aria-hidden="true">!</div>
          <h2>Couldn't load your orders</h2>
          <p>${escapeHtml(err.message || 'Please try again in a moment.')}</p>
          <button type="button" class="btn btn-primary" id="retry-orders-btn">Try again</button>
        </div>
      `;
      document.getElementById('retry-orders-btn')?.addEventListener('click', init);
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
