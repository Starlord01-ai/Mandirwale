// js/components/catalog.js — Product Catalog Grid, Search, Filters, Per-Page Selector & Pagination

import { state } from '../state.js';

export function renderCatalog() {
  const container = document.getElementById('products-section');
  if (!container) return;

  // Filter products
  let filtered = [...state.products];

  // Search query filter
  if (state.searchQuery) {
    const q = state.searchQuery.toLowerCase();
    filtered = filtered.filter(p =>
      (p.name && p.name.toLowerCase().includes(q)) ||
      (p.description && p.description.toLowerCase().includes(q)) ||
      (p.material && p.material.toLowerCase().includes(q)) ||
      (p.category && p.category.toLowerCase().includes(q))
    );
  }

  // Category filter
  if (state.activeTab !== 'all') {
    filtered = filtered.filter(p => p.category === state.activeTab);
  }

  // Material filter
  if (state.activeMaterial !== 'all') {
    filtered = filtered.filter(p => p.material === state.activeMaterial);
  }

  // Sorting
  if (state.sortBy === 'low-high') {
    filtered.sort((a, b) => (a.price || 0) - (b.price || 0));
  } else if (state.sortBy === 'high-low') {
    filtered.sort((a, b) => (b.price || 0) - (a.price || 0));
  } else if (state.sortBy === 'featured') {
    filtered.sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0));
  }

  // Pagination calculation
  const totalItems = filtered.length;
  const totalPages = Math.ceil(totalItems / state.pageSize) || 1;
  if (state.currentPage > totalPages) state.currentPage = totalPages;

  const startIndex = (state.currentPage - 1) * state.pageSize;
  const paginated = filtered.slice(startIndex, startIndex + state.pageSize);

  container.innerHTML = `
    <div class="section-head">
      <div>
        <div class="eyebrow">OUR CATALOGUE</div>
        <div class="section-title">Explore Mandirs & Murtis</div>
      </div>
      <div class="section-note" style="display:flex;align-items:center;gap:.6rem">
        <span>Showing ${paginated.length} of ${totalItems} Items (Page ${state.currentPage} of ${totalPages})</span>
        <select class="select" id="per-page-select" style="width:auto;padding:.3rem .5rem;font-size:.78rem">
          <option value="12" ${state.pageSize === 12 ? 'selected' : ''}>12 per page</option>
          <option value="16" ${state.pageSize === 16 ? 'selected' : ''}>16 per page</option>
          <option value="24" ${state.pageSize === 24 ? 'selected' : ''}>24 per page</option>
          <option value="32" ${state.pageSize === 32 ? 'selected' : ''}>32 per page</option>
        </select>
      </div>
    </div>

    <!-- Filters Bar -->
    <div class="filters">
      <input type="text" class="input" id="catalog-search" placeholder="🔍 Search mandir, Ganesh, Shivji, Makrana..." value="${state.searchQuery}">
      
      <select class="select" id="catalog-category-filter">
        <option value="all" ${state.activeTab === 'all' ? 'selected' : ''}>All Categories</option>
        <option value="Marble Temple" ${state.activeTab === 'Marble Temple' ? 'selected' : ''}>Marble Temple</option>
        <option value="Murti / Idol" ${state.activeTab === 'Murti / Idol' ? 'selected' : ''}>Murti / Idol</option>
        <option value="Corian Mandir" ${state.activeTab === 'Corian Mandir' ? 'selected' : ''}>Corian Mandir</option>
        <option value="Custom" ${state.activeTab === 'Custom' ? 'selected' : ''}>Custom Design</option>
      </select>

      <select class="select" id="catalog-material-filter">
        <option value="all" ${state.activeMaterial === 'all' ? 'selected' : ''}>All Materials</option>
        <option value="Makrana Marble" ${state.activeMaterial === 'Makrana Marble' ? 'selected' : ''}>Makrana Marble</option>
        <option value="Vietnam White" ${state.activeMaterial === 'Vietnam White' ? 'selected' : ''}>Vietnam White</option>
        <option value="Black Granite" ${state.activeMaterial === 'Black Granite' ? 'selected' : ''}>Black Granite</option>
        <option value="Corian" ${state.activeMaterial === 'Corian' ? 'selected' : ''}>Corian</option>
      </select>

      <select class="select" id="catalog-sort">
        <option value="featured" ${state.sortBy === 'featured' ? 'selected' : ''}>Sort: Featured</option>
        <option value="low-high" ${state.sortBy === 'low-high' ? 'selected' : ''}>Price: Low to High</option>
        <option value="high-low" ${state.sortBy === 'high-low' ? 'selected' : ''}>Price: High to Low</option>
      </select>
    </div>

    <!-- Grid -->
    ${paginated.length > 0 ? `
    <div class="grid">
      ${paginated.map(p => `
        <div class="card ${p.featured ? 'is-featured' : ''}" onclick="window.openProductDetail('${p.id}')">
          <div class="thumb">
            <img src="${p.image}" alt="${p.name}" loading="lazy" onerror="window.handleImgError(this)">
            <span class="tag">${p.category || 'Mandir'}</span>
            ${p.sold ? '<span class="sold">SOLD OUT</span>' : ''}
          </div>
          <div class="card-body">
            <div class="kicker">${p.material || 'Marble'}</div>
            <div class="name">${p.name}</div>
            <div class="meta">
              <span class="chip">📏 ${p.size || 'Custom'}</span>
            </div>
            <div class="price">₹${p.price ? p.price.toLocaleString('en-IN') : 'Price on Request'}</div>
            <div class="card-actions" onclick="event.stopPropagation()">
              <button class="btn small" onclick="window.openProductDetail('${p.id}')">View Details</button>
              <button class="btn small primary" onclick="window.addToCart('${p.id}')">🛒 Add to Cart</button>
            </div>
          </div>
        </div>
      `).join('')}
    </div>
    ` : `
    <div style="text-align:center;padding:3rem 1rem;background:var(--paper);border:1px solid var(--line);border-radius:8px">
      <div style="font-size:2rem;margin-bottom:.5rem">🔍</div>
      <h3 style="margin:0 0 .5rem">No Matching Mandirs or Murtis Found</h3>
      <p style="color:var(--muted);font-size:.9rem;margin:0 0 1rem">Try adjusting your search terms or material filters.</p>
      <button class="btn primary" id="reset-filters-btn">Reset All Filters</button>
    </div>
    `}

    <!-- Pagination & Next/Prev Swipe Navigation -->
    ${totalPages > 1 ? `
    <div class="pagination" style="align-items:center;gap:.5rem">
      <button class="btn primary" ${state.currentPage === 1 ? 'disabled style="opacity:.4;cursor:not-allowed"' : ''} id="prev-page-btn">← Prev Page</button>
      
      <div style="display:flex;gap:.3rem;flex-wrap:wrap">
        ${Array.from({ length: totalPages }, (_, i) => i + 1).map(page => `
          <button class="${page === state.currentPage ? 'active' : ''}" data-page="${page}">${page}</button>
        `).join('')}
      </div>

      <button class="btn primary" ${state.currentPage === totalPages ? 'disabled style="opacity:.4;cursor:not-allowed"' : ''} id="next-page-btn">Next Page →</button>
    </div>
    ` : ''}
  `;

  // Attach Event Listeners
  const searchInput = document.getElementById('catalog-search');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      state.searchQuery = e.target.value;
      state.currentPage = 1;
      renderCatalog();
    });
  }

  const perPageSelect = document.getElementById('per-page-select');
  if (perPageSelect) {
    perPageSelect.addEventListener('change', (e) => {
      state.pageSize = parseInt(e.target.value, 10);
      state.currentPage = 1;
      renderCatalog();
    });
  }

  const catSelect = document.getElementById('catalog-category-filter');
  if (catSelect) {
    catSelect.addEventListener('change', (e) => {
      state.activeTab = e.target.value;
      state.currentPage = 1;
      renderCatalog();
    });
  }

  const matSelect = document.getElementById('catalog-material-filter');
  if (matSelect) {
    matSelect.addEventListener('change', (e) => {
      state.activeMaterial = e.target.value;
      state.currentPage = 1;
      renderCatalog();
    });
  }

  const sortSelect = document.getElementById('catalog-sort');
  if (sortSelect) {
    sortSelect.addEventListener('change', (e) => {
      state.sortBy = e.target.value;
      renderCatalog();
    });
  }

  const resetBtn = document.getElementById('reset-filters-btn');
  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      state.searchQuery = '';
      state.activeTab = 'all';
      state.activeMaterial = 'all';
      state.sortBy = 'featured';
      state.currentPage = 1;
      renderCatalog();
    });
  }

  // Navigation buttons
  const prevBtn = document.getElementById('prev-page-btn');
  if (prevBtn) {
    prevBtn.addEventListener('click', () => {
      if (state.currentPage > 1) {
        state.currentPage--;
        renderCatalog();
        container.scrollIntoView({ behavior: 'smooth' });
      }
    });
  }

  const nextBtn = document.getElementById('next-page-btn');
  if (nextBtn) {
    nextBtn.addEventListener('click', () => {
      if (state.currentPage < totalPages) {
        state.currentPage++;
        renderCatalog();
        container.scrollIntoView({ behavior: 'smooth' });
      }
    });
  }

  document.querySelectorAll('.pagination button[data-page]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      state.currentPage = parseInt(e.target.dataset.page, 10);
      renderCatalog();
      container.scrollIntoView({ behavior: 'smooth' });
    });
  });
}
