(() => {
  const {
    getCart,
    getCartTotals,
    updateCartItemQty,
    removeFromCart,
    formatPrice,
    escapeHtml,
    attachImageFallback,
  } = window.Vero;

  const rootEl = document.getElementById('cart-root');

  function renderCart() {
    const items = getCart();

    if (items.length === 0) {
      rootEl.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon" aria-hidden="true">🛍</div>
          <h2>Your cart is empty</h2>
          <p>Looks like you haven't added anything yet. Explore our curated lineup and find your next favorite.</p>
          <a href="index.html#catalog" class="btn btn-primary btn-lg">Start Shopping</a>
        </div>
      `;
      return;
    }

    const totals = getCartTotals(items);
    const progressPct = Math.min(100, (totals.subtotal / totals.freeShippingThreshold) * 100);
    const shippingMessage =
      totals.remainingForFreeShipping === 0
        ? `🎉 You've unlocked complimentary express shipping!`
        : `Add ${formatPrice(totals.remainingForFreeShipping)} more for free express shipping.`;

    rootEl.innerHTML = `
      <div class="split-layout">
        <div class="panel">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:1.15rem;">
            <h2 class="panel-title" style="margin:0;">Items (${items.reduce((s, i) => s + i.quantity, 0)})</h2>
            <a href="index.html#catalog" class="btn btn-ghost btn-sm">Continue shopping</a>
          </div>

          <div class="cart-list">
            ${items
              .map(
                (item) => `
                <article class="cart-item" data-id="${item.id}">
                  <a href="product.html?id=${item.id}">
                    <img src="${escapeHtml(item.image_url)}" alt="${escapeHtml(item.name)}" class="cart-item-img" />
                  </a>
                  <div class="cart-item-info">
                    <a href="product.html?id=${item.id}" class="cart-item-title">${escapeHtml(item.name)}</a>
                    <div class="cart-item-meta">
                      ${escapeHtml(item.category || 'Essential')} &middot; ${formatPrice(item.price)} each
                    </div>
                    <div class="qty-stepper qty-sm" aria-label="Quantity for ${escapeHtml(item.name)}">
                      <button type="button" class="js-qty-dec" data-id="${item.id}" aria-label="Decrease quantity of ${escapeHtml(item.name)}">−</button>
                      <input type="number" class="js-qty-input" data-id="${item.id}" value="${item.quantity}" min="1" max="${item.stock || 99}" aria-label="Quantity of ${escapeHtml(item.name)}" />
                      <button type="button" class="js-qty-inc" data-id="${item.id}" aria-label="Increase quantity of ${escapeHtml(item.name)}" ${item.stock && item.quantity >= item.stock ? 'disabled' : ''}>+</button>
                    </div>
                  </div>
                  <div class="cart-item-actions">
                    <span class="price">${formatPrice(item.price * item.quantity)}</span>
                    <button type="button" class="btn btn-danger-ghost btn-sm js-remove" data-id="${item.id}">Remove</button>
                  </div>
                </article>`
              )
              .join('')}
          </div>
        </div>

        <aside class="panel panel-sticky" aria-label="Order summary">
          <h2 class="panel-title">Order Summary</h2>

          <div class="shipping-progress">
            <div>${shippingMessage}</div>
            <div class="shipping-bar" aria-hidden="true">
              <div class="shipping-bar-fill" style="width:${progressPct}%"></div>
            </div>
          </div>

          <div class="summary-rows">
            <div class="summary-row">
              <span>Subtotal</span>
              <strong>${formatPrice(totals.subtotal)}</strong>
            </div>
            <div class="summary-row">
              <span>Shipping</span>
              <strong>${totals.shipping === 0 ? 'Free' : formatPrice(totals.shipping)}</strong>
            </div>
            <div class="summary-row summary-total">
              <span>Total</span>
              <span>${formatPrice(totals.total)}</span>
            </div>
          </div>

          <a href="checkout.html" class="btn btn-primary btn-lg btn-block" style="margin-top:1.35rem;">
            Proceed to Checkout
          </a>
          <p style="margin:0.85rem 0 0;text-align:center;font-size:0.81rem;color:var(--ink-muted);">
            Taxes included where applicable &middot; Secure checkout
          </p>
        </aside>
      </div>
    `;

    rootEl.querySelectorAll('img').forEach(attachImageFallback);

    rootEl.querySelectorAll('.js-qty-dec').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = Number(btn.dataset.id);
        const current = getCart().find((i) => i.id === id);
        if (current) updateCartItemQty(id, current.quantity - 1);
      });
    });

    rootEl.querySelectorAll('.js-qty-inc').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = Number(btn.dataset.id);
        const current = getCart().find((i) => i.id === id);
        if (current) updateCartItemQty(id, current.quantity + 1);
      });
    });

    rootEl.querySelectorAll('.js-qty-input').forEach((input) => {
      input.addEventListener('change', () => {
        const id = Number(input.dataset.id);
        updateCartItemQty(id, Number(input.value));
      });
    });

    rootEl.querySelectorAll('.js-remove').forEach((btn) => {
      btn.addEventListener('click', () => {
        removeFromCart(Number(btn.dataset.id));
      });
    });
  }

  document.addEventListener('DOMContentLoaded', renderCart);
  window.addEventListener('vero:cart-updated', renderCart);
})();
