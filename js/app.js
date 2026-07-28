// js/app.js — Main Application Bootstrap & Controller

import { state, DEFAULT_STATE, loadLocalStore, saveLocalStore } from './state.js';
import { fetchState } from './api.js';
import { renderHero } from './components/hero.js';
import { renderCatalog } from './components/catalog.js';
import { renderGallery, initLightbox } from './components/gallery.js';
import { renderChatbot } from './components/chatbot.js';
import {
  openProductDetail, closeProductDetail, shareProduct
} from './components/product-modal.js';
import {
  addToCart, updateQty, removeFromCart, updateCartBadge,
  openCartModal, closeCartModal
} from './components/cart-checkout.js';
import { openAdminModal, closeAdminModal } from './components/admin.js';

// Expose global methods for inline HTML onclick handlers
window.openProductDetail = openProductDetail;
window.shareProduct = shareProduct;
window.addToCart = addToCart;
window.updateQty = updateQty;
window.removeFromCart = removeFromCart;
window.openCartModal = openCartModal;
window.openAdminModal = openAdminModal;
window.renderCatalog = renderCatalog;

window.showToast = (msg, duration = 3000) => {
  const toast = document.getElementById('toast');
  if (!toast) return;
  toast.textContent = msg;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), duration);
};

window.resetToFreshDefaults = async () => {
  state.products = DEFAULT_STATE.products;
  state.gallery = DEFAULT_STATE.gallery;
  state.settings = DEFAULT_STATE.settings;
  await saveLocalStore({
    products: state.products,
    gallery: state.gallery,
    settings: state.settings
  });
  renderHero();
  renderCatalog();
  renderGallery();
  window.showToast('Reset to fresh default products & images!');
};

// Global image fallback handler
window.handleImgError = (imgEl) => {
  imgEl.onerror = null;
  imgEl.src = 'https://images.unsplash.com/photo-1609766857041-ed402ea8069a?q=80&w=800&auto=format&fit=crop';
};

// ── Application Initialization ─────────────────────────────────────────────
async function initApp() {
  const serverState = await fetchState();
  const localState = await loadLocalStore();

  if (serverState && Array.isArray(serverState.products) && serverState.products.length > 0) {
    state.products = serverState.products;
    state.gallery = serverState.gallery || DEFAULT_STATE.gallery;
    state.settings = serverState.settings || DEFAULT_STATE.settings;
  } else if (localState && Array.isArray(localState.products) && localState.products.length > 0) {
    // Sanity check: if localState contains broken image URLs, reset to default state
    const hasBrokenUrl = localState.products.some(p => p.image && p.image.includes('photo-1567591414436'));
    if (hasBrokenUrl) {
      state.products = DEFAULT_STATE.products;
      state.gallery = DEFAULT_STATE.gallery;
      state.settings = DEFAULT_STATE.settings;
    } else {
      state.products = localState.products;
      state.gallery = localState.gallery || DEFAULT_STATE.gallery;
      state.settings = localState.settings || DEFAULT_STATE.settings;
    }
  } else {
    state.products = DEFAULT_STATE.products;
    state.gallery = DEFAULT_STATE.gallery;
    state.settings = DEFAULT_STATE.settings;
  }

  // Mirror to local IndexedDB
  await saveLocalStore({
    products: state.products,
    gallery: state.gallery,
    settings: state.settings
  });

  // Render all components
  renderHero();
  renderCatalog();
  renderGallery();
  renderChatbot();
  initLightbox();
  updateCartBadge();

  // Global listeners
  document.getElementById('brand-link')?.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  document.getElementById('nav-admin-btn')?.addEventListener('click', openAdminModal);
  document.getElementById('nav-cart-btn')?.addEventListener('click', openCartModal);

  document.getElementById('detail-modal-close')?.addEventListener('click', closeProductDetail);
  document.getElementById('cart-modal-close')?.addEventListener('click', closeCartModal);
  document.getElementById('admin-modal-close')?.addEventListener('click', closeAdminModal);

  // Mobile Bottom Navigation Bar Routing
  document.querySelectorAll('.mobile-nav-btn[data-route]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      document.querySelectorAll('.mobile-nav-btn').forEach(b => b.classList.remove('active'));
      const target = e.currentTarget;
      target.classList.add('active');

      const route = target.dataset.route;
      if (route === 'home') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else if (route === 'mandirs') {
        state.activeTab = 'Marble Temple';
        renderCatalog();
        document.getElementById('products-section')?.scrollIntoView({ behavior: 'smooth' });
      } else if (route === 'idols') {
        state.activeTab = 'Murti / Idol';
        renderCatalog();
        document.getElementById('products-section')?.scrollIntoView({ behavior: 'smooth' });
      }
    });
  });

  // Sticky Filter Bar Scroll Trigger
  const stickyFilters = document.getElementById('sticky-filters');
  const catalogEl = document.getElementById('products-section');
  
  if (stickyFilters && catalogEl) {
    window.addEventListener('scroll', () => {
      const rect = catalogEl.getBoundingClientRect();
      if (rect.top < 100 && rect.bottom > 400) {
        stickyFilters.classList.add('active');
      } else {
        stickyFilters.classList.remove('active');
      }
    });
  }

  // Scroll Fade Rise Animations
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
      }
    });
  }, { threshold: 0.1 });

  document.querySelectorAll('.fade-rise').forEach(el => observer.observe(el));
}

document.addEventListener('DOMContentLoaded', initApp);
