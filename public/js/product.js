(() => {
  const { apiFetch, addToCart, formatPrice, escapeHtml, attachImageFallback } = window.Vero;

  const rootEl = document.getElementById('product-detail-root');
  const breadcrumbEl = document.getElementById('breadcrumb');
  const relatedSection = document.getElementById('related-section');
  const relatedGrid = document.getElementById('related-grid');

  function renderError(title, message) {
    rootEl.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon" aria-hidden="true">!</div>
        <h2>${escapeHtml(title)}</h2>
        <p>${escapeHtml(message)}</p>
        <a href="index.html" class="btn btn-primary">Back to catalog</a>
      </div>
    `;
  }

  function renderRelated(products) {
    if (!products || products.length === 0) return;
    relatedSection.style.display = 'block';

    relatedGrid.innerHTML = products
      .map(
        (p) => `
        <article class="product-card">
          <a href="product.html?id=${p.id}" class="product-media">
            <img src="${escapeHtml(p.image_url)}" alt="${escapeHtml(p.name)}" loading="lazy" />
            <div class="card-badges">
              <span class="badge badge-category">${escapeHtml(p.category)}</span>
            </div>
          </a>
          <div class="product-body">
            <h3 class="product-title">
              <a href="product.html?id=${p.id}">${escapeHtml(p.name)}</a>
            </h3>
            <div class="product-footer">
              <span class="price">${formatPrice(p.price)}</span>
              <a href="product.html?id=${p.id}" class="btn btn-secondary btn-sm">View</a>
            </div>
          </div>
        </article>`
      )
      .join('');

    relatedGrid.querySelectorAll('img').forEach(attachImageFallback);
  }

  function renderProduct(product) {
    document.title = `${product.name} — Vero Goods`;
    breadcrumbEl.innerHTML = `
      <a href="index.html">Home</a>
      <span aria-hidden="true">/</span>
      <a href="index.html?category=${encodeURIComponent(product.category)}#catalog">${escapeHtml(product.category)}</a>
      <span aria-hidden="true">/</span>
      <span aria-current="page">${escapeHtml(product.name)}</span>
    `;

    const outOfStock = product.stock <= 0;
    const lowStock = product.stock > 0 && product.stock <= 10;
    const stockClass = outOfStock ? 'badge-out' : lowStock ? 'badge-low' : 'badge-success';
    const stockText = outOfStock
      ? 'Out of stock'
      : lowStock
        ? `Low stock — only ${product.stock} remaining`
        : `In stock (${product.stock} available)`;

    rootEl.innerHTML = `
      <div class="product-detail">
        <div class="detail-image-wrap">
          <img src="${escapeHtml(product.image_url)}" alt="${escapeHtml(product.name)}" id="detail-img" />
        </div>

        <div class="detail-info">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:1rem;flex-wrap:wrap;">
            <span class="badge badge-category" style="background:var(--surface-muted);">${escapeHtml(product.category)}</span>
            <span class="rating" style="font-size:0.92rem;">
              <span class="rating-star" aria-hidden="true">★</span>
              ${Number(product.rating).toFixed(1)}
              <span style="color:var(--ink-muted);font-weight:400;">(${product.review_count} reviews)</span>
            </span>
          </div>

          <h1 class="detail-title">${escapeHtml(product.name)}</h1>
          <div class="detail-price">${formatPrice(product.price)}</div>

          <div class="stock-indicator ${stockClass}" role="status">
            <span class="stock-dot" aria-hidden="true"></span>
            <span>${escapeHtml(stockText)}</span>
          </div>

          <p class="detail-desc">${escapeHtml(product.description)}</p>

          <div class="detail-controls">
            <div class="qty-stepper" aria-label="Quantity selector">
              <button type="button" id="qty-dec" aria-label="Decrease quantity" ${outOfStock ? 'disabled' : ''}>−</button>
              <label for="qty-input" class="sr-only">Quantity</label>
              <input
                type="number"
                id="qty-input"
                value="1"
                min="1"
                max="${Math.max(1, product.stock)}"
                ${outOfStock ? 'disabled' : ''}
              />
              <button type="button" id="qty-inc" aria-label="Increase quantity" ${outOfStock ? 'disabled' : ''}>+</button>
            </div>

            <button
              type="button"
              id="add-to-cart-btn"
              class="btn btn-primary btn-lg"
              style="flex:1 1 200px;"
              ${outOfStock ? 'disabled' : ''}
            >
              ${outOfStock ? 'Out of Stock' : 'Add to Cart'}
            </button>

            ${
              outOfStock
                ? ''
                : `<button type="button" id="buy-now-btn" class="btn btn-dark btn-lg">Buy Now</button>`
            }
          </div>

          <ul class="perks-list">
            <li><span aria-hidden="true">✓</span> Free express shipping on orders over $100</li>
            <li><span aria-hidden="true">✓</span> 30-day easy returns &amp; exchanges</li>
            <li><span aria-hidden="true">✓</span> Backed by a 2-year Vero Goods warranty</li>
          </ul>
        </div>
      </div>
    `;

    attachImageFallback(document.getElementById('detail-img'));

    if (!outOfStock) {
      const qtyInput = document.getElementById('qty-input');
      const decBtn = document.getElementById('qty-dec');
      const incBtn = document.getElementById('qty-inc');

      const clampQty = (value) => Math.max(1, Math.min(product.stock, Math.floor(Number(value) || 1)));
      const syncButtons = () => {
        const val = clampQty(qtyInput.value);
        qtyInput.value = String(val);
        decBtn.disabled = val <= 1;
        incBtn.disabled = val >= product.stock;
      };

      decBtn.addEventListener('click', () => {
        qtyInput.value = String(clampQty(Number(qtyInput.value) - 1));
        syncButtons();
      });

      incBtn.addEventListener('click', () => {
        qtyInput.value = String(clampQty(Number(qtyInput.value) + 1));
        syncButtons();
      });

      qtyInput.addEventListener('change', syncButtons);
      syncButtons();

      document.getElementById('add-to-cart-btn').addEventListener('click', () => {
        addToCart(product, clampQty(qtyInput.value));
      });

      document.getElementById('buy-now-btn').addEventListener('click', () => {
        const added = addToCart(product, clampQty(qtyInput.value));
        if (added) {
          window.location.href = 'checkout.html';
        }
      });
    }
  }

  async function init() {
    const params = new URLSearchParams(window.location.search);
    const id = params.get('id');
    if (!id) {
      renderError('No product selected', 'Choose an item from the catalog to view full details.');
      return;
    }

    rootEl.innerHTML = `
      <div class="product-detail" aria-hidden="true">
        <div class="skeleton detail-image-wrap"></div>
        <div style="display:grid;gap:1rem;">
          <div class="skeleton" style="height:24px;width:30%;"></div>
          <div class="skeleton" style="height:38px;width:85%;"></div>
          <div class="skeleton" style="height:32px;width:28%;"></div>
          <div class="skeleton" style="height:90px;width:100%;"></div>
          <div class="skeleton" style="height:48px;width:100%;"></div>
        </div>
      </div>
    `;

    try {
      const data = await apiFetch(`/api/products/${encodeURIComponent(id)}`);
      renderProduct(data.product);
      renderRelated(data.related);
    } catch (err) {
      renderError('Product not found', err.message || 'This item may have been removed.');
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
