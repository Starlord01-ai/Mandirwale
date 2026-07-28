// js/app.js — Robust Application Bootstrap & Controller

import { state, DEFAULT_STATE, loadLocalStore, saveLocalStore } from './state.js';
import { fetchState, saveState } from './api.js';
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
  state.products = [...DEFAULT_STATE.products];
  state.gallery = [...DEFAULT_STATE.gallery];
  state.settings = { ...DEFAULT_STATE.settings };
  try {
    await saveLocalStore({
      products: state.products,
      gallery: state.gallery,
      settings: state.settings
    });
    await saveState({
      products: state.products,
      gallery: state.gallery,
      settings: state.settings
    });
  } catch (e) {
    console.warn('Could not save reset to storage:', e);
  }
  renderHero();
  renderCatalog();
  renderGallery();
  window.showToast('Reset to fresh default products & images!');
};

// Global image fallback handler
window.handleImgError = (imgEl) => {
  if (!imgEl) return;
  imgEl.onerror = null;
  imgEl.src = 'https://images.unsplash.com/photo-1609766857041-ed402ea8069a?q=80&w=800&auto=format&fit=crop';
};

// ── Application Initialization ─────────────────────────────────────────────
async function initApp() {
  try {
    const serverState = await fetchState().catch(() => null);
    const localState = await loadLocalStore().catch(() => null);

    const serverProducts = (serverState && Array.isArray(serverState.products)) ? serverState.products : [];
    const localProducts = (localState && Array.isArray(localState.products)) ? localState.products : [];

    // Prioritize the dataset with more items (e.g. after a batch PDF import)
    if (localProducts.length > serverProducts.length) {
      state.products = localProducts;
      state.gallery = (localState && Array.isArray(localState.gallery)) ? localState.gallery : DEFAULT_STATE.gallery;
      state.settings = (localState && localState.settings) ? localState.settings : DEFAULT_STATE.settings;

      // Auto-sync local state up to Cloudflare backend
      saveState({
        products: state.products,
        gallery: state.gallery,
        settings: state.settings
      }).catch(err => console.warn('Background Cloudflare auto-sync:', err));
    } else if (serverProducts.length > 0) {
      state.products = serverProducts;
      state.gallery = (serverState && Array.isArray(serverState.gallery)) ? serverState.gallery : DEFAULT_STATE.gallery;
      state.settings = (serverState && serverState.settings) ? serverState.settings : DEFAULT_STATE.settings;
    } else {
      state.products = [...DEFAULT_STATE.products];
      state.gallery = [...DEFAULT_STATE.gallery];
      state.settings = { ...DEFAULT_STATE.settings };
    }
  } catch (err) {
    console.error('App init state load error, using default state:', err);
    state.products = [...DEFAULT_STATE.products];
    state.gallery = [...DEFAULT_STATE.gallery];
    state.settings = { ...DEFAULT_STATE.settings };
  }

  // Always attempt local IndexedDB mirror
  try {
    await saveLocalStore({
      products: state.products,
      gallery: state.gallery,
      settings: state.settings
    });
  } catch (e) {
    console.warn('IndexedDB mirror error:', e);
  }

  // Guaranteed UI rendering
  try { renderHero(); } catch (e) { console.error('Hero render error:', e); }
  try { renderCatalog(); } catch (e) { console.error('Catalog render error:', e); }
  try { renderGallery(); } catch (e) { console.error('Gallery render error:', e); }
  try { renderChatbot(); } catch (e) { console.error('Chatbot render error:', e); }
  try { initLightbox(); } catch (e) { console.error('Lightbox init error:', e); }
  try { updateCartBadge(); } catch (e) { console.error('Cart badge error:', e); }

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
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
        }
      });
    }, { threshold: 0.1 });

    document.querySelectorAll('.fade-rise').forEach(el => observer.observe(el));
  } else {
    document.querySelectorAll('.fade-rise').forEach(el => el.classList.add('visible'));
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initApp);
} else {
  initApp();
}
