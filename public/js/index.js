(() => {
  const { apiFetch, addToCart, formatPrice, escapeHtml, attachImageFallback } = window.Vero;

  const state = {
    search: '',
    category: 'All',
    sort: 'featured',
    categories: [],
    products: [],
    debounceTimer: null,
  };

  const gridEl = document.getElementById('product-grid');
  const pillsEl = document.getElementById('category-pills');
  const searchInput = document.getElementById('search-input');
  const searchClear = document.getElementById('search-clear');
  const sortSelect = document.getElementById('sort-select');
  const resultsMeta = document.getElementById('results-meta');

  function renderSkeletons(count = 8) {
    gridEl.innerHTML = Array.from({ length: count })
      .map(
        () => `
        <div class="skeleton-card" aria-hidden="true">
          <div class="skeleton skeleton-img"></div>
          <div class="skeleton-body">
            <div class="skeleton" style="height:14px;width:45%;"></div>
            <div class="skeleton" style="height:20px;width:82%;"></div>
            <div class="skeleton" style="height:14px;width:95%;"></div>
            <div class="skeleton" style="height:34px;width:100%;margin-top:0.5rem;"></div>
          </div>
        </div>`
      )
      .join('');
  }

  function renderCategories() {
    const totalCount = state.categories.reduce((sum, c) => sum + Number(c.count), 0);
    const items = [{ category: 'All', count: totalCount }, ...state.categories];

    pillsEl.innerHTML = items
      .map(
        (item) => `
        <button
          type="button"
          class="pill-btn ${state.category.toLowerCase() === item.category.toLowerCase() ? 'active' : ''}"
          data-category="${escapeHtml(item.category)}"
          aria-pressed="${state.category.toLowerCase() === item.category.toLowerCase()}"
        >
          ${escapeHtml(item.category)}<span class="pill-count">(${item.count})</span>
        </button>`
      )
      .join('');

    pillsEl.querySelectorAll('.pill-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.category = btn.dataset.category;
        renderCategories();
        updateQueryUrl();
        loadProducts();
      });
    });
  }

  function renderProducts() {
    if (state.products.length === 0) {
      resultsMeta.textContent = '0 products found';
      gridEl.innerHTML = `
        <div class="empty-state" style="grid-column:1 / -1;">
          <div class="empty-icon" aria-hidden="true">⌕</div>
          <h2>No products match your filter</h2>
          <p>Try a different search keyword or switch back to all categories.</p>
          <button type="button" class="btn btn-primary" id="reset-filters-btn">Reset filters</button>
        </div>
      `;
      document.getElementById('reset-filters-btn')?.addEventListener('click', () => {
        state.search = '';
        state.category = 'All';
        state.sort = 'featured';
        searchInput.value = '';
        sortSelect.value = 'featured';
        searchClear.classList.remove('visible');
        renderCategories();
        updateQueryUrl();
        loadProducts();
      });
      return;
    }

    const label = state.products.length === 1 ? 'product' : 'products';
    const catNote = state.category !== 'All' ? ` in ${state.category}` : '';
    const searchNote = state.search ? ` matching "${state.search}"` : '';
    resultsMeta.textContent = `Showing ${state.products.length} ${label}${catNote}${searchNote}`;

    gridEl.innerHTML = state.products
      .map((p) => {
        const outOfStock = p.stock <= 0;
        const lowStock = p.stock > 0 && p.stock <= 10;
        const stockBadge = outOfStock
          ? `<span class="badge badge-out">Out of stock</span>`
          : lowStock
            ? `<span class="badge badge-low">Only ${p.stock} left</span>`
            : p.featured
              ? `<span class="badge badge-featured">Featured</span>`
              : '';

        return `
          <article class="product-card">
            <a href="product.html?id=${p.id}" class="product-media" aria-label="View details for ${escapeHtml(p.name)}">
              <img src="${escapeHtml(p.image_url)}" alt="${escapeHtml(p.name)}" loading="lazy" />
              <div class="card-badges">
                <span class="badge badge-category">${escapeHtml(p.category)}</span>
                ${stockBadge}
              </div>
            </a>
            <div class="product-body">
              <div class="product-meta-row">
                <span>${escapeHtml(p.category)}</span>
                <span class="rating" title="${p.rating} out of 5 stars">
                  <span class="rating-star" aria-hidden="true">★</span>
                  ${Number(p.rating).toFixed(1)}
                  <span style="color:var(--ink-muted);font-weight:400;">(${p.review_count})</span>
                </span>
              </div>
              <h3 class="product-title">
                <a href="product.html?id=${p.id}">${escapeHtml(p.name)}</a>
              </h3>
              <p class="product-desc-clamp">${escapeHtml(p.description)}</p>
              <div class="product-footer">
                <span class="price">${formatPrice(p.price)}</span>
                <button
                  type="button"
                  class="btn btn-primary btn-sm js-add-to-cart"
                  data-id="${p.id}"
                  ${outOfStock ? 'disabled' : ''}
                >
                  ${outOfStock ? 'Sold Out' : 'Add to Cart'}
                </button>
              </div>
            </div>
          </article>`;
      })
      .join('');

    gridEl.querySelectorAll('img').forEach(attachImageFallback);
    gridEl.querySelectorAll('.js-add-to-cart').forEach((btn) => {
      btn.addEventListener('click', () => {
        const product = state.products.find((item) => item.id === Number(btn.dataset.id));
        if (product) {
          addToCart(product, 1);
        }
      });
    });
  }

  function updateQueryUrl() {
    const params = new URLSearchParams();
    if (state.category && state.category !== 'All') params.set('category', state.category);
    if (state.search) params.set('search', state.search);
    if (state.sort && state.sort !== 'featured') params.set('sort', state.sort);
    const qs = params.toString();
    const newUrl = `${window.location.pathname}${qs ? `?${qs}` : ''}${window.location.hash}`;
    window.history.replaceState({}, '', newUrl);
  }

  async function loadCategories() {
    try {
      const data = await apiFetch('/api/products/categories');
      state.categories = data.categories || [];
      renderCategories();
    } catch (err) {
      console.error('Failed to load categories:', err);
    }
  }

  async function loadProducts() {
    renderSkeletons(8);
    try {
      const params = new URLSearchParams();
      if (state.search) params.set('search', state.search);
      if (state.category && state.category !== 'All') params.set('category', state.category);
      if (state.sort) params.set('sort', state.sort);

      const data = await apiFetch(`/api/products?${params.toString()}`);
      state.products = data.products || [];
      renderProducts();
    } catch (err) {
      resultsMeta.textContent = '';
      gridEl.innerHTML = `
        <div class="empty-state" style="grid-column:1 / -1;">
          <div class="empty-icon" aria-hidden="true">!</div>
          <h2>Couldn't load products</h2>
          <p>${escapeHtml(err.message || 'Please check that the server is running and try again.')}</p>
          <button type="button" class="btn btn-primary" id="retry-btn">Try again</button>
        </div>
      `;
      document.getElementById('retry-btn')?.addEventListener('click', loadProducts);
    }
  }

  function init() {
    const params = new URLSearchParams(window.location.search);
    if (params.get('category')) state.category = params.get('category');
    if (params.get('search')) {
      state.search = params.get('search');
      searchInput.value = state.search;
      searchClear.classList.add('visible');
    }
    if (params.get('sort')) {
      state.sort = params.get('sort');
      sortSelect.value = state.sort;
    }

    searchInput.addEventListener('input', () => {
      const value = searchInput.value.trim();
      searchClear.classList.toggle('visible', value.length > 0);
      clearTimeout(state.debounceTimer);
      state.debounceTimer = setTimeout(() => {
        state.search = value;
        updateQueryUrl();
        loadProducts();
      }, 220);
    });

    searchClear.addEventListener('click', () => {
      searchInput.value = '';
      searchClear.classList.remove('visible');
      state.search = '';
      searchInput.focus();
      updateQueryUrl();
      loadProducts();
    });

    sortSelect.addEventListener('change', () => {
      state.sort = sortSelect.value;
      updateQueryUrl();
      loadProducts();
    });

    loadCategories();
    loadProducts();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
