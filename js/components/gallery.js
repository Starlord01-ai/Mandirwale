// js/components/gallery.js — Desktop Tilt Showcase, Mobile Swipe Carousel & Lightbox Zoom

import { state } from '../state.js';

let currentSwipeIdx = 0;

export function renderGallery() {
  const container = document.getElementById('gallery-section');
  if (!container) return;

  const s = state.settings || {};
  const images = state.gallery || [];

  if (images.length === 0) {
    container.innerHTML = '';
    return;
  }

  container.innerHTML = `
    <div class="gallery-eyebrow">${s.galEyebrow || 'REAL INSTALLATIONS'}</div>
    <div class="gallery-headline">${s.galHeadline || 'Delivered to Devotees Nationwide'}</div>
    <div class="gallery-sub">${s.galSub || 'Explore genuine home mandir setups crafted and installed by our master artisans.'}</div>

    <!-- Desktop Scattered Tilt Showcase -->
    <div class="gallery-float">
      ${chunkArray(images, 5).map(col => `
        <div class="gallery-col">
          ${col.map((img, i) => `
            <div class="gallery-card" onclick="window.openLightbox('${img}')">
              <img src="${img}" alt="Customer Installation ${i+1}" loading="lazy" onerror="window.handleImgError(this)">
            </div>
          `).join('')}
        </div>
      `).join('')}
    </div>

    <!-- Mobile Swipe Carousel -->
    <div class="gallery-swipe">
      <div class="swipe-stage" id="swipe-stage">
        <img id="swipe-img" src="${images[0]}" alt="Installation Showcase" onclick="window.openLightbox(this.src)" onerror="window.handleImgError(this)">
        <div class="swipe-counter" id="swipe-counter">1 / ${images.length}</div>
      </div>
      <div class="swipe-dots" id="swipe-dots">
        ${images.map((_, i) => `<span class="swipe-dot ${i === 0 ? 'active' : ''}"></span>`).join('')}
      </div>
      <div style="display:flex;justify-content:center;gap:.6rem;margin-top:.4rem">
        <button class="btn small" id="swipe-prev-btn">← Prev</button>
        <button class="btn small" id="swipe-next-btn">Next →</button>
      </div>
    </div>
  `;

  // Attach mobile swipe handlers
  const prevBtn = document.getElementById('swipe-prev-btn');
  const nextBtn = document.getElementById('swipe-next-btn');

  if (prevBtn) {
    prevBtn.addEventListener('click', () => {
      currentSwipeIdx = (currentSwipeIdx - 1 + images.length) % images.length;
      updateSwipeImage(images);
    });
  }

  if (nextBtn) {
    nextBtn.addEventListener('click', () => {
      currentSwipeIdx = (currentSwipeIdx + 1) % images.length;
      updateSwipeImage(images);
    });
  }
}

function updateSwipeImage(images) {
  const imgEl = document.getElementById('swipe-img');
  const counterEl = document.getElementById('swipe-counter');
  const dots = document.querySelectorAll('.swipe-dot');

  if (imgEl) imgEl.src = images[currentSwipeIdx];
  if (counterEl) counterEl.textContent = `${currentSwipeIdx + 1} / ${images.length}`;
  
  dots.forEach((dot, i) => {
    dot.classList.toggle('active', i === currentSwipeIdx);
  });
}

function chunkArray(arr, cols) {
  const result = Array.from({ length: cols }, () => []);
  arr.forEach((item, idx) => {
    result[idx % cols].push(item);
  });
  return result.filter(col => col.length > 0);
}

// ── Lightbox Pinch-to-Zoom Engine ──────────────────────────────────────────────
export function initLightbox() {
  const overlay = document.getElementById('zoom-overlay');
  const container = document.getElementById('zoom-container');
  const img = document.getElementById('zoom-img');
  const closeBtn = document.getElementById('zoom-close');

  if (!overlay || !container || !img) return;

  let scale = 1;
  let pointX = 0;
  let pointY = 0;
  let startX = 0;
  let startY = 0;
  let isDragging = false;

  window.openLightbox = (src) => {
    img.src = src;
    scale = 1;
    pointX = 0;
    pointY = 0;
    updateTransform();
    overlay.classList.add('open');
  };

  const closeLightbox = () => {
    overlay.classList.remove('open');
  };

  if (closeBtn) closeBtn.addEventListener('click', closeLightbox);
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay || e.target === container) closeLightbox();
  });

  function updateTransform() {
    img.style.transform = `translate(${pointX}px, ${pointY}px) scale(${scale})`;
  }

  // Zoom on wheel
  container.addEventListener('wheel', (e) => {
    e.preventDefault();
    const delta = e.deltaY > 0 ? -0.2 : 0.2;
    scale = Math.min(Math.max(1, scale + delta), 4);
    if (scale === 1) { pointX = 0; pointY = 0; }
    updateTransform();
  }, { passive: false });

  // Panning
  container.addEventListener('mousedown', (e) => {
    if (scale > 1) {
      isDragging = true;
      startX = e.clientX - pointX;
      startY = e.clientY - pointY;
    }
  });

  window.addEventListener('mousemove', (e) => {
    if (isDragging && scale > 1) {
      pointX = e.clientX - startX;
      pointY = e.clientY - startY;
      updateTransform();
    }
  });

  window.addEventListener('mouseup', () => {
    isDragging = false;
  });

  // Double click reset
  container.addEventListener('dblclick', () => {
    scale = scale > 1 ? 1 : 2.5;
    pointX = 0;
    pointY = 0;
    updateTransform();
  });
}
