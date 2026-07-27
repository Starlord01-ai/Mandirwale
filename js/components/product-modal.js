// js/components/product-modal.js — Product Detail Drawer Modal & Material Guide

import { state } from '../state.js';

export function openProductDetail(productId) {
  const p = state.products.find(item => item.id === productId);
  if (!p) return;

  const modal = document.getElementById('product-detail-modal');
  const body = document.getElementById('product-detail-body');
  if (!modal || !body) return;

  const s = state.settings || {};
  const wa = s.whatsapp || '918010631117';

  // Related products
  const related = state.products.filter(item => item.id !== p.id && item.category === p.category).slice(0, 5);

  body.innerHTML = `
    <div class="detail-grid">
      <div class="product-photo">
        <img class="detail-img" src="${p.image}" alt="${p.name}" onclick="window.openLightbox('${p.image}')">
        <div style="font-size:.72rem;color:var(--muted);text-align:center;margin-top:.4rem">🔍 Click image to zoom & pan</div>
      </div>
      <div class="detail-copy">
        <div class="kicker">${p.category}</div>
        <h2 style="font-size:1.5rem;margin:.2rem 0 .5rem">${p.name}</h2>
        <div class="meta">
          <span class="chip">🪨 ${p.material || 'Marble'}</span>
          <span class="chip">📏 ${p.size || 'Custom Dimensions'}</span>
          ${p.sold ? '<span class="chip" style="background:#8d1f14;color:#fff">Sold Out</span>' : '<span class="chip" style="background:#25d366;color:#fff">Available</span>'}
        </div>
        <div class="price" style="font-size:1.4rem;margin:.8rem 0">
          ₹${p.price ? p.price.toLocaleString('en-IN') : 'Price on Request'}
        </div>
        <p style="margin-bottom:1.2rem">${p.description || 'Premium marble craftsmanship, hand-carved by master artisans.'}</p>
        
        <div style="display:flex;gap:.5rem;flex-wrap:wrap;margin-bottom:1rem">
          <button class="btn primary" onclick="window.addToCart('${p.id}'); document.getElementById('product-detail-modal').classList.remove('open')">🛒 Add to Cart</button>
          <button class="btn" style="background:#25d366;color:#fff;border-color:#25d366" onclick="window.open('https://wa.me/${wa}?text=${encodeURIComponent('Namaste! I am interested in ordering: ' + p.name + ' (Price: ₹' + (p.price || 'Request') + '). Could you share custom options?')}')">💬 Order via WhatsApp</button>
          <button class="btn" onclick="window.shareProduct('${p.id}')">↗ Share</button>
        </div>

        <!-- Interactive Material Guide Accordion -->
        <details class="material-guide">
          <summary>📐 Material Comparison Guide (Makrana vs Vietnam vs Corian)</summary>
          <div class="material-compare">
            <div class="mat-item" style="border-color:rgba(184,138,45,.4);background:rgba(215,177,100,.06)">
              <span class="mat-badge" style="background:var(--gold);color:#fff">MAKRANA MARBLE</span>
              <h5>Pure White Sangemarmar</h5>
              <p>100% pure Indian marble from Rajasthan. Never turns yellow over time. Highly durable and sacred for home temples.</p>
            </div>
            <div class="mat-item">
              <span class="mat-badge" style="background:var(--ink);color:#fff">VIETNAM WHITE</span>
              <h5>Flawless Snow White</h5>
              <p>Ultra-bright crystal white marble imported from Vietnam. Perfect for high-detail god idols (murtis) and smooth faces.</p>
            </div>
            <div class="mat-item">
              <span class="mat-badge" style="background:#7c3aed;color:#fff">CORIAN STONE</span>
              <h5>CNC LED Backlit</h5>
              <p>Non-porous acrylic solid surface. Allows intricate laser-cut LED jali backlighting and seamless modern mandirs.</p>
            </div>
          </div>
        </details>

        <!-- Related Products Carousel -->
        ${related.length > 0 ? `
        <div class="related-section">
          <h4>Complementary & Similar Items</h4>
          <div class="related-grid">
            ${related.map(r => `
              <div class="related-card" onclick="window.openProductDetail('${r.id}')">
                <img src="${r.image}" alt="${r.name}">
                <div class="related-card-name">${r.name}</div>
                <div class="related-card-price">₹${r.price ? r.price.toLocaleString('en-IN') : 'On Request'}</div>
              </div>
            `).join('')}
          </div>
        </div>
        ` : ''}
      </div>
    </div>
  `;

  modal.classList.add('open');
}

export function closeProductDetail() {
  const modal = document.getElementById('product-detail-modal');
  if (modal) modal.classList.remove('open');
}

export function shareProduct(productId) {
  const p = state.products.find(item => item.id === productId);
  if (!p) return;

  const shareData = {
    title: `${p.name} - Jainson Marble`,
    text: `Check out this exquisite ${p.name} at Jainson Marble!`,
    url: window.location.href
  };

  if (navigator.share) {
    navigator.share(shareData).catch(() => {});
  } else {
    navigator.clipboard.writeText(window.location.href);
    window.showToast('Product link copied to clipboard!');
  }
}
