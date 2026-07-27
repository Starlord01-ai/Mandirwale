// js/components/cart-checkout.js — Cart Drawer, UPI QR Payments & WhatsApp Checkout

import { state } from '../state.js';

export function addToCart(productId) {
  const p = state.products.find(item => item.id === productId);
  if (!p) return;

  const existing = state.cart.find(c => c.id === productId);
  if (existing) {
    existing.qty++;
  } else {
    state.cart.push({ ...p, qty: 1 });
  }

  updateCartBadge();
  window.showToast(`Added "${p.name}" to cart!`);
}

export function updateQty(productId, delta) {
  const item = state.cart.find(c => c.id === productId);
  if (!item) return;

  item.qty += delta;
  if (item.qty <= 0) {
    state.cart = state.cart.filter(c => c.id !== productId);
  }

  updateCartBadge();
  renderCartModal();
}

export function removeFromCart(productId) {
  state.cart = state.cart.filter(c => c.id !== productId);
  updateCartBadge();
  renderCartModal();
}

export function updateCartBadge() {
  const totalItems = state.cart.reduce((sum, item) => sum + item.qty, 0);
  document.querySelectorAll('.cart-badge').forEach(b => {
    b.textContent = totalItems;
    b.style.display = totalItems > 0 ? 'inline-block' : 'none';
  });
}

export function openCartModal() {
  renderCartModal();
  const modal = document.getElementById('cart-modal');
  if (modal) modal.classList.add('open');
}

export function closeCartModal() {
  const modal = document.getElementById('cart-modal');
  if (modal) modal.classList.remove('open');
}

export function renderCartModal() {
  const body = document.getElementById('cart-modal-body');
  if (!body) return;

  const totalAmount = state.cart.reduce((sum, i) => sum + (i.price || 0) * i.qty, 0);
  const s = state.settings || {};

  if (state.cart.length === 0) {
    body.innerHTML = `
      <div style="text-align:center;padding:2.5rem 1rem">
        <div style="font-size:2.5rem;margin-bottom:.5rem">🛒</div>
        <h3 style="margin:0 0 .4rem">Your Cart is Empty</h3>
        <p style="color:var(--muted);font-size:.88rem;margin:0 0 1.2rem">Browse our handcrafted mandirs & murtis to add items.</p>
        <button class="btn primary" onclick="document.getElementById('cart-modal').classList.remove('open'); document.getElementById('products-section').scrollIntoView({behavior:'smooth'})">Explore Collection</button>
      </div>
    `;
    return;
  }

  body.innerHTML = `
    <div style="max-height:40vh;overflow-y:auto;margin-bottom:1rem">
      ${state.cart.map(item => `
        <div class="cart-row">
          <img src="${item.image}" alt="${item.name}">
          <div>
            <div style="font-weight:700;font-size:.88rem">${item.name}</div>
            <div style="color:var(--gold);font-weight:700;font-size:.82rem">₹${(item.price || 0).toLocaleString('en-IN')}</div>
          </div>
          <div class="qty">
            <button class="btn small" onclick="window.updateQty('${item.id}', -1)">−</button>
            <span style="font-weight:700;font-size:.85rem;padding:0 .3rem">${item.qty}</span>
            <button class="btn small" onclick="window.updateQty('${item.id}', 1)">+</button>
            <button class="btn danger small" onclick="window.removeFromCart('${item.id}')" style="margin-left:.3rem">✕</button>
          </div>
        </div>
      `).join('')}
    </div>

    <div style="display:flex;justify-content:space-between;align-items:center;padding:.8rem 0;border-top:2px solid var(--line);border-bottom:1px solid var(--line);font-size:1.1rem;font-weight:800">
      <span>Total Amount:</span>
      <span style="color:var(--gold)">₹${totalAmount.toLocaleString('en-IN')}</span>
    </div>

    <!-- Customer Checkout Form -->
    <div style="margin-top:1rem">
      <h4 style="font-family:var(--font-serif);margin:0 0 .6rem">Delivery & Contact Details</h4>
      <div class="form-grid">
        <label>Full Name <input class="input" id="checkout-name" placeholder="Enter your full name"></label>
        <label>Phone / WhatsApp Number <input class="input" id="checkout-phone" placeholder="10-digit mobile number"></label>
        <label class="full">Delivery Address <textarea class="textarea" id="checkout-address" placeholder="Street address, city, state & pincode"></textarea></label>
      </div>

      <div style="display:flex;gap:.5rem;margin-top:1rem;flex-wrap:wrap">
        <button class="btn primary" id="btn-show-upi" style="flex:1">📱 Pay via UPI QR Code</button>
        <button class="btn" id="btn-wa-order" style="flex:1;background:#25d366;color:#fff;border-color:#25d366">💬 Order via WhatsApp</button>
      </div>

      <!-- Instant UPI QR Section -->
      <div class="qr-section" id="upi-qr-section">
        <h4>Scan QR Code using Google Pay, PhonePe, Paytm or BHIM</h4>
        <div id="payment-qr"></div>
        <p style="text-align:center;font-size:.78rem;color:var(--muted);margin:.4rem 0">UPI ID: <strong>${s.upiId || '8010631117@upi'}</strong></p>
        <button class="btn primary" id="btn-confirm-upi-paid" style="width:100%">✅ Confirm Payment & Send Order</button>
      </div>
    </div>
  `;

  // Attach event handlers
  document.getElementById('btn-show-upi')?.addEventListener('click', () => {
    const qrSec = document.getElementById('upi-qr-section');
    if (!qrSec) return;

    qrSec.classList.add('show');
    const qrDiv = document.getElementById('payment-qr');
    const upiUri = `upi://pay?pa=${s.upiId || '8010631117@upi'}&pn=Jainson%20Marble&am=${totalAmount}&cu=INR`;
    
    // Quick canvas/img QR generator using public QR API
    qrDiv.innerHTML = `<img src="https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(upiUri)}" alt="UPI QR Code" style="border:2px solid var(--gold);border-radius:8px;padding:.4rem;background:#fff">`;
  });

  document.getElementById('btn-wa-order')?.addEventListener('click', () => {
    triggerWhatsAppOrder('Direct WhatsApp Order');
  });

  document.getElementById('btn-confirm-upi-paid')?.addEventListener('click', () => {
    triggerWhatsAppOrder('UPI QR Payment Initiated');
  });
}

function triggerWhatsAppOrder(paymentMode) {
  const name = document.getElementById('checkout-name')?.value || 'Valued Customer';
  const phone = document.getElementById('checkout-phone')?.value || 'Not provided';
  const address = document.getElementById('checkout-address')?.value || 'Not provided';
  const s = state.settings || {};
  const wa = s.whatsapp || '918010631117';

  const itemsList = state.cart.map(i => `• ${i.name} (Qty: ${i.qty}) - ₹${((i.price || 0) * i.qty).toLocaleString('en-IN')}`).join('\n');
  const totalAmount = state.cart.reduce((sum, i) => sum + (i.price || 0) * i.qty, 0);

  const text = `*NEW ORDER - JAINSON MARBLE*\n\n*Mode:* ${paymentMode}\n*Customer:* ${name}\n*Phone:* ${phone}\n*Address:* ${address}\n\n*Order Summary:*\n${itemsList}\n\n*Total Amount:* ₹${totalAmount.toLocaleString('en-IN')}`;

  window.open(`https://wa.me/${wa}?text=${encodeURIComponent(text)}`);
  
  // Clear cart on successful order trigger
  state.cart = [];
  updateCartBadge();
  closeCartModal();
  window.showToast('Order details sent to WhatsApp!');
}
