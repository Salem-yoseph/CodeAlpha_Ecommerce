(() => {
  const {
    isAuthenticated,
    getUser,
    getCart,
    getCartTotals,
    clearCart,
    apiFetch,
    formatPrice,
    formatDate,
    escapeHtml,
    attachImageFallback,
    showToast,
    setupAccessibleValidation,
  } = window.Vero;

  const rootEl = document.getElementById('checkout-root');

  function renderAuthRequired() {
    rootEl.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon" aria-hidden="true">🔒</div>
        <h2>Sign in to complete your order</h2>
        <p>Please sign in or create a free account so we can securely process your order and save it to your order history.</p>
        <div style="display:flex;gap:0.75rem;justify-content:center;flex-wrap:wrap;">
          <a href="login.html?next=checkout.html" class="btn btn-primary btn-lg">Sign In</a>
          <a href="login.html?tab=register&next=checkout.html" class="btn btn-secondary btn-lg">Create Account</a>
        </div>
      </div>
    `;
  }

  function renderEmptyCart() {
    rootEl.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon" aria-hidden="true">🛍</div>
        <h2>Your cart is empty</h2>
        <p>Add some products to your cart before heading to checkout.</p>
        <a href="index.html#catalog" class="btn btn-primary btn-lg">Browse Catalog</a>
      </div>
    `;
  }

  function renderConfirmation(order) {
    rootEl.innerHTML = `
      <div class="confirmation-card" role="status">
        <div class="confirmation-icon" aria-hidden="true">✓</div>
        <h2 style="margin:0 0 0.4rem;font-size:1.75rem;letter-spacing:-0.03em;">Thank you for your order!</h2>
        <p style="margin:0;color:var(--ink-muted);">
          We've received your order <strong>${escapeHtml(order.order_number)}</strong> and reserved your items.
        </p>

        <div class="confirmation-details">
          <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:0.75rem;margin-bottom:1rem;padding-bottom:0.85rem;border-bottom:1px solid var(--border);">
            <div>
              <span class="order-meta-label">Order Number</span>
              <span class="order-meta-val">${escapeHtml(order.order_number)}</span>
            </div>
            <div>
              <span class="order-meta-label">Date</span>
              <span class="order-meta-val">${escapeHtml(formatDate(order.created_at))}</span>
            </div>
            <div>
              <span class="order-meta-label">Status</span>
              <span class="badge badge-success">${escapeHtml(order.status)}</span>
            </div>
          </div>

          <div style="display:grid;gap:0.75rem;margin-bottom:1rem;">
            ${order.items
              .map(
                (item) => `
                <div class="order-item-row">
                  <img src="${escapeHtml(item.product_image)}" alt="${escapeHtml(item.product_name)}" />
                  <div>
                    <div style="font-weight:700;font-size:0.93rem;">${escapeHtml(item.product_name)}</div>
                    <div style="font-size:0.82rem;color:var(--ink-muted);">Qty ${item.quantity} &times; ${formatPrice(item.unit_price)}</div>
                  </div>
                  <strong>${formatPrice(item.line_total)}</strong>
                </div>`
              )
              .join('')}
          </div>

          <div class="summary-rows" style="padding-top:0.85rem;border-top:1px solid var(--border);">
            <div class="summary-row">
              <span>Subtotal</span>
              <strong>${formatPrice(order.subtotal)}</strong>
            </div>
            <div class="summary-row">
              <span>Shipping</span>
              <strong>${Number(order.shipping_cost) === 0 ? 'Free' : formatPrice(order.shipping_cost)}</strong>
            </div>
            <div class="summary-row summary-total">
              <span>Total Paid (${escapeHtml(order.payment_method)})</span>
              <span>${formatPrice(order.total)}</span>
            </div>
          </div>

          <div style="margin-top:1rem;padding-top:0.85rem;border-top:1px solid var(--border);font-size:0.87rem;color:var(--ink-secondary);">
            <strong>Shipping to:</strong> ${escapeHtml(order.shipping_name)} — ${escapeHtml(order.shipping_address)}, ${escapeHtml(order.shipping_city)}, ${escapeHtml(order.shipping_postal)}, ${escapeHtml(order.shipping_country)}
          </div>
        </div>

        <div style="display:flex;gap:0.85rem;justify-content:center;flex-wrap:wrap;">
          <a href="orders.html" class="btn btn-primary btn-lg">View Order History</a>
          <a href="index.html#catalog" class="btn btn-secondary btn-lg">Continue Shopping</a>
        </div>
      </div>
    `;

    rootEl.querySelectorAll('img').forEach(attachImageFallback);
  }

  function renderCheckoutForm() {
    const user = getUser();
    const items = getCart();
    const totals = getCartTotals(items);

    rootEl.innerHTML = `
      <div class="split-layout">
        <form id="checkout-form" class="panel" novalidate>
          <div id="checkout-alert" role="alert" style="display:none;"></div>

          <h2 class="panel-title">Shipping Information</h2>
          <div class="form-grid" style="margin-bottom:1.65rem;">
            <div class="field">
              <label for="shipping-name">Recipient full name</label>
              <input
                type="text"
                id="shipping-name"
                name="name"
                class="input"
                required
                minlength="2"
                autocomplete="name"
                value="${escapeHtml(user?.name || '')}"
                placeholder="Alex Rivera"
                data-error="err-name"
              />
              <span id="err-name" class="error-msg">Enter the recipient's full name.</span>
            </div>

            <div class="field">
              <label for="shipping-email">Contact email</label>
              <span id="email-hint" class="field-hint">Order confirmation will be sent here.</span>
              <input
                type="email"
                id="shipping-email"
                name="email"
                class="input"
                required
                autocomplete="email"
                value="${escapeHtml(user?.email || '')}"
                placeholder="you@example.com"
                aria-describedby="email-hint"
                data-error="err-email"
              />
              <span id="err-email" class="error-msg">Enter a valid email address.</span>
            </div>

            <div class="field field-full">
              <label for="shipping-address">Street address</label>
              <input
                type="text"
                id="shipping-address"
                name="address"
                class="input"
                required
                minlength="5"
                autocomplete="street-address"
                placeholder="123 Market Street, Apt 4B"
                data-error="err-address"
              />
              <span id="err-address" class="error-msg">Enter your full street address.</span>
            </div>

            <div class="field">
              <label for="shipping-city">City</label>
              <input
                type="text"
                id="shipping-city"
                name="city"
                class="input"
                required
                minlength="2"
                autocomplete="address-level2"
                placeholder="San Francisco"
                data-error="err-city"
              />
              <span id="err-city" class="error-msg">Enter your city.</span>
            </div>

            <div class="field">
              <label for="shipping-postal">Postal / ZIP code</label>
              <input
                type="text"
                id="shipping-postal"
                name="postalCode"
                class="input"
                required
                minlength="3"
                autocomplete="postal-code"
                placeholder="94105"
                data-error="err-postal"
              />
              <span id="err-postal" class="error-msg">Enter a valid postal or ZIP code.</span>
            </div>

            <div class="field field-full">
              <label for="shipping-country">Country</label>
              <input
                type="text"
                id="shipping-country"
                name="country"
                class="input"
                required
                minlength="2"
                autocomplete="country-name"
                placeholder="United States"
                data-error="err-country"
              />
              <span id="err-country" class="error-msg">Enter your country.</span>
            </div>
          </div>

          <h2 class="panel-title">Payment Method</h2>
          <p style="margin:-0.65rem 0 0.85rem;font-size:0.84rem;color:var(--ink-muted);">
            Demo checkout — no real card will be charged.
          </p>
          <div class="payment-options" role="radiogroup" aria-label="Select payment method">
            <div class="payment-option">
              <input type="radio" id="pay-card" name="paymentMethod" value="Card" checked />
              <label for="pay-card">💳 Credit / Debit Card</label>
            </div>
            <div class="payment-option">
              <input type="radio" id="pay-paypal" name="paymentMethod" value="PayPal" />
              <label for="pay-paypal">🅿 PayPal</label>
            </div>
            <div class="payment-option">
              <input type="radio" id="pay-cod" name="paymentMethod" value="Cash on Delivery" />
              <label for="pay-cod">📦 Cash on Delivery</label>
            </div>
          </div>

          <button type="submit" id="place-order-btn" class="btn btn-primary btn-lg btn-block" style="margin-top:1.75rem;">
            Place Order &middot; ${formatPrice(totals.total)}
          </button>
        </form>

        <aside class="panel panel-sticky" aria-label="Order summary">
          <h2 class="panel-title">Order Summary</h2>
          <div class="mini-cart-items">
            ${items
              .map(
                (item) => `
                <div class="mini-item">
                  <img src="${escapeHtml(item.image_url)}" alt="${escapeHtml(item.name)}" />
                  <div>
                    <div class="mini-item-title">${escapeHtml(item.name)}</div>
                    <div class="mini-item-qty">Qty ${item.quantity} &times; ${formatPrice(item.price)}</div>
                  </div>
                  <strong style="font-size:0.9rem;font-variant-numeric:tabular-nums;">${formatPrice(item.price * item.quantity)}</strong>
                </div>`
              )
              .join('')}
          </div>

          <div class="summary-rows" style="padding-top:0.85rem;border-top:1px solid var(--border);">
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
          <a href="cart.html" class="btn btn-ghost btn-sm btn-block" style="margin-top:0.9rem;">Edit Cart</a>
        </aside>
      </div>
    `;

    rootEl.querySelectorAll('img').forEach(attachImageFallback);

    const form = document.getElementById('checkout-form');
    const alertEl = document.getElementById('checkout-alert');
    const submitBtn = document.getElementById('place-order-btn');

    setupAccessibleValidation(form);

    const showAlert = (msg) => {
      alertEl.className = 'alert alert-error';
      alertEl.textContent = msg;
      alertEl.style.display = 'flex';
      alertEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
    };

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      alertEl.style.display = 'none';
      form.classList.add('was-validated');

      if (!form.checkValidity()) {
        form.querySelector(':invalid')?.focus();
        showAlert('Please review and complete the highlighted shipping fields.');
        return;
      }

      const formData = new FormData(form);
      const payload = {
        items: getCart().map((item) => ({
          productId: item.id,
          quantity: item.quantity,
        })),
        shipping: {
          name: String(formData.get('name') || '').trim(),
          email: String(formData.get('email') || '').trim(),
          address: String(formData.get('address') || '').trim(),
          city: String(formData.get('city') || '').trim(),
          postalCode: String(formData.get('postalCode') || '').trim(),
          country: String(formData.get('country') || '').trim(),
        },
        paymentMethod: String(formData.get('paymentMethod') || 'Card'),
      };

      const originalLabel = submitBtn.textContent;
      submitBtn.disabled = true;
      submitBtn.textContent = 'Placing order...';

      try {
        const data = await apiFetch('/api/orders', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        clearCart();
        showToast(`Order ${data.order.order_number} placed successfully!`, 'success', 5000);
        renderConfirmation(data.order);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } catch (err) {
        if (err.status === 401) {
          showToast('Please sign in to place your order.', 'error');
          renderAuthRequired();
          return;
        }
        showAlert(err.message || 'Could not place order. Please try again.');
        showToast(err.message || 'Order failed.', 'error');
        submitBtn.disabled = false;
        submitBtn.textContent = originalLabel;
      }
    });
  }

  function init() {
    if (!isAuthenticated()) {
      renderAuthRequired();
      return;
    }
    if (getCart().length === 0) {
      renderEmptyCart();
      return;
    }
    renderCheckoutForm();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
