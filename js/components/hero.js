// js/components/hero.js — Hero Section, Spotlight Card & Trust Badges Component

import { state } from '../state.js';

export function renderHero() {
  const container = document.getElementById('hero-container');
  if (!container) return;

  const s = state.settings || {};
  const featuredProduct = state.products.find(p => p.featured) || state.products[0];

  window.renderHero = renderHero;

  container.innerHTML = `
    <div class="hero">
      <div class="hero-copy fade-rise visible">
        <div class="eyebrow">✦ PREMIUM HANDCRAFTED MARBLE MANDIRS & MURTIS ✦</div>
        <h1>
          ${s.heroTitle || 'Handcrafted Marble Mandirs & Divine Murtis'}
          <span class="h1-gold">Directly from Delhi Artisans</span>
        </h1>
        <p>${s.heroSub || 'Master marble mandir carving, custom temple sizing, and divine idol sculptures. Pan-India safe delivery.'}</p>
        <div class="hero-actions">
          <button class="btn primary" onclick="document.getElementById('products-section').scrollIntoView({behavior:'smooth'})">Explore Collection →</button>
          <button class="btn" style="background:#25d366;color:#fff;border-color:#25d366" onclick="window.open('https://wa.me/${s.whatsapp || '918010631117'}?text=Namaste!%20I%20want%20to%20enquire%20about%20a%20custom%20marble%20mandir/murti.')">💬 Custom Order Enquiry</button>
        </div>
      </div>
      <div class="hero-media fade-rise visible delay-1">
        <img src="${s.heroImg || 'https://images.unsplash.com/photo-1609766857041-ed402ea8069a?q=80&w=800&auto=format&fit=crop'}" alt="Jainson Marble Showcase" onerror="window.handleImgError(this)">
        <div class="hero-badge">
          <strong>30+ Years Legacy</strong><br>
          <span style="opacity:.8;font-size:.72rem">Mangolpur Kalan Marble Market, Delhi</span>
        </div>
      </div>
    </div>

    <div class="trust fade-rise visible delay-2">
      <div class="trust-card">
        <strong>100% Pure Marble</strong>
        <span>Makrana, Vietnam White & Solid Granite</span>
      </div>
      <div class="trust-card">
        <strong>Pan-India Shipping</strong>
        <span>Wooden Crate Safe Door Delivery</span>
      </div>
      <div class="trust-card">
        <strong>Custom Sizing</strong>
        <span>Tailored to Your Home & Office Space</span>
      </div>
      <div class="trust-card">
        <strong>Master Artisans</strong>
        <span>Traditional Indian Temple Architecture</span>
      </div>
    </div>

    ${featuredProduct ? `
    <div class="section" style="padding-bottom:0">
      <div class="spotlight-card fade-rise visible delay-3">
        <img class="spotlight-img" src="${featuredProduct.image}" alt="${featuredProduct.name}" onerror="window.handleImgError(this)">
        <div class="spotlight-copy">
          <div class="spotlight-label">✦ Featured Showcase Piece</div>
          <div class="spotlight-name">${featuredProduct.name}</div>
          <div class="spotlight-price">₹${featuredProduct.price ? featuredProduct.price.toLocaleString('en-IN') : 'Price on Request'}</div>
          <div class="spotlight-desc">${featuredProduct.description || 'Premium marble craftsmanship, carved by master artisans.'}</div>
          <div style="display:flex;gap:.5rem;flex-wrap:wrap">
            <button class="btn primary" onclick="window.openProductDetail('${featuredProduct.id}')">View Details →</button>
            <button class="btn" style="background:#25d366;color:#fff;border-color:#25d366" onclick="window.open('https://wa.me/${s.whatsapp || '918010631117'}?text=${encodeURIComponent('Enquiry for Featured Item: ' + featuredProduct.name)}')">WhatsApp Enquiry</button>
          </div>
        </div>
      </div>
    </div>
    ` : ''}

    <div class="section">
      <div style="text-align:center;margin-bottom:1rem">
        <div class="eyebrow">CRAFTSMANSHIP PROCESS</div>
        <h2 style="font-size:1.5rem;margin:0">How Our Master Mandirs Are Carved</h2>
      </div>
      <div class="process-grid">
        <div class="process-step">
          <div class="process-num">1</div>
          <span class="process-icon">🪨</span>
          <h3>Stone Selection</h3>
          <p>We hand-select flawless slabs of Makrana White Marble, Vietnam White, or Corian stone with zero cracks.</p>
        </div>
        <div class="process-step">
          <div class="process-num">2</div>
          <span class="process-icon">⚒️</span>
          <h3>Master Carving</h3>
          <p>Artisans meticulously chisel shikhara domes, peacock pillars, and divine idol features using traditional tools.</p>
        </div>
        <div class="process-step">
          <div class="process-num">3</div>
          <span class="process-icon">✨</span>
          <h3>Polishing & Finishing</h3>
          <p>Hand-buffed to a mirror gloss finish with pure gold leaf highlighting for a timeless shine.</p>
        </div>
      </div>
    </div>
  `;
}
