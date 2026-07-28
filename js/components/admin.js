// js/components/admin.js — Comprehensive Admin Dashboard & Import/Export Suite

import { state, saveLocalStore, compressImageToWebP } from '../state.js';
import {
  adminLogin, saveState, uploadImageFile, getDiagnostics, testCloudflareSync,
  describeImageWithAI, generateAIDescription, setupTotp,
  confirmTotp, disableTotp, getTotpStatus
} from '../api.js';
import { extractImagesFromPDF } from '../pdf-importer.js';

let pendingPdfImages = [];

export function openAdminModal() {
  const modal = document.getElementById('admin-modal');
  if (!modal) return;

  if (state.authToken) {
    renderAdminDashboard();
  } else {
    renderAdminLogin();
  }
  modal.classList.add('open');
}

export function closeAdminModal() {
  const modal = document.getElementById('admin-modal');
  if (modal) modal.classList.remove('open');
}

function renderAdminLogin() {
  const body = document.getElementById('admin-modal-body');
  if (!body) return;

  body.innerHTML = `
    <div style="max-width:380px;margin:1rem auto;padding:1rem">
      <div style="text-align:center;margin-bottom:1.2rem">
        <div style="font-size:2rem;margin-bottom:.3rem">🔒</div>
        <h3 style="margin:0 0 .3rem">Admin Dashboard Login</h3>
        <p style="color:var(--muted);font-size:.82rem;margin:0">Enter password to access product & catalog controls.</p>
      </div>

      <div class="form-grid">
        <label>Admin Password
          <input type="password" class="input" id="login-password" placeholder="Default: marble123">
        </label>
        
        <label id="totp-input-group" style="display:none">2FA Authenticator Code
          <input type="text" class="input" id="login-totp" placeholder="6-digit TOTP code">
        </label>
      </div>

      <div class="attempts-bar" style="margin-top:1rem">
        <div class="attempts-fill" id="login-attempts-fill" style="width:0%"></div>
      </div>
      <div id="login-error" style="color:#8d1f14;font-size:.8rem;margin-top:.4rem;text-align:center"></div>

      <button class="btn primary" id="login-submit-btn" style="width:100%;margin-top:1rem">Unlock Dashboard</button>
    </div>
  `;

  document.getElementById('login-submit-btn')?.addEventListener('click', handleAdminLoginSubmit);
}

async function handleAdminLoginSubmit() {
  const pw = document.getElementById('login-password')?.value || '';
  const totp = document.getElementById('login-totp')?.value || '';
  const errDiv = document.getElementById('login-error');

  if (!pw) {
    if (errDiv) errDiv.textContent = 'Please enter admin password.';
    return;
  }

  try {
    const res = await adminLogin(pw, totp);
    if (res.requireTotp) {
      document.getElementById('totp-input-group').style.display = 'grid';
      if (errDiv) errDiv.textContent = 'Enter your 6-digit Authenticator app code.';
      return;
    }

    state.authToken = res.token || 'dev-session';
    localStorage.setItem('mandirwale_token', state.authToken);
    window.showToast('Logged in successfully!');
    renderAdminDashboard();
  } catch (e) {
    if (errDiv) errDiv.textContent = e.message;
  }
}

async function renderAdminDashboard() {
  const body = document.getElementById('admin-modal-body');
  if (!body) return;

  const diag = await getDiagnostics();

  body.innerHTML = `
    <!-- Diagnostics Banner & Live Test Tool -->
    <div style="background:var(--ink);color:var(--paper);padding:.8rem 1rem;border-radius:6px;margin-bottom:1rem;font-size:.8rem;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:.5rem;flex-shrink:0">
      <div>
        <strong>Storage Engine:</strong> <span style="color:${diag?.r2Bound || diag?.kvBound ? 'var(--gold2)' : '#ff6b6b'}">${diag?.activeStorageEngine || 'Local Browser IndexedDB Fallback'}</span> &nbsp;|&nbsp;
        <strong>R2:</strong> ${diag?.r2Bound ? '✅ Bound' : '⚠️ Not Bound'} &nbsp;|&nbsp;
        <strong>KV:</strong> ${diag?.kvBound ? '✅ Bound' : '⚠️ Not Bound'} &nbsp;|&nbsp;
        <strong>Groq AI:</strong> ${diag?.groqConfigured ? '✅ Active' : '⚠️ Not Set'}
      </div>
      <div style="display:flex;gap:.4rem">
        <button class="btn small" style="background:#25d366;color:#fff;border-color:#25d366" id="btn-run-diag-test">🔌 Test Cloudflare Sync</button>
        <button class="btn small danger" id="admin-logout-btn">Logout</button>
      </div>
    </div>

    <!-- Diagnostic Test Output Drawer -->
    <div id="diag-test-output" style="display:none;background:#1a1005;color:#ffd97a;padding:1rem;border-radius:6px;margin-bottom:1rem;font-size:.82rem;line-height:1.5;border:1px solid var(--gold)"></div>

    <!-- Admin Tabs -->
    <div class="admin-tabs">
      <button class="active" data-admin-tab="products">📦 Products (${state.products.length})</button>
      <button data-admin-tab="imports">📄 PDF / File Import & Export</button>
      <button data-admin-tab="gallery">🖼️ Gallery (${state.gallery.length})</button>
      <button data-admin-tab="settings">⚙️ Settings</button>
      <button data-admin-tab="security">🔐 Security & 2FA</button>
    </div>

    <!-- TAB 1: PRODUCTS -->
    <div class="admin-tab-content active" id="tab-products">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:1rem;flex-wrap:wrap;gap:.5rem">
        <div style="display:flex;gap:.5rem">
          <button class="btn primary" id="btn-add-new-product">+ Add New Product</button>
          <button class="btn" onclick="window.resetToFreshDefaults()" title="Wipe local browser cache and restore clean default products">🔄 Reset Local Cache</button>
        </div>
        <div style="display:flex;gap:.5rem">
          <button class="btn danger" id="btn-bulk-delete" style="display:none">🗑 Delete Selected</button>
          <button class="btn primary" id="btn-save-all-state">💾 Save All Changes</button>
        </div>
      </div>

      <!-- Add Product Form Container -->
      <div id="add-product-form-container" style="display:none;background:var(--stone);padding:1rem;border-radius:8px;margin-bottom:1rem">
        <h4 style="margin:0 0 .8rem;font-family:var(--font-serif)">Add New Product Listing</h4>
        <div class="form-grid">
          <label>Product Title <input class="input" id="new-p-name" placeholder="e.g. Hand-Carved Makrana Mandir"></label>
          <label>Category
            <select class="select" id="new-p-category">
              <option value="Marble Temple">Marble Temple</option>
              <option value="Murti / Idol">Murti / Idol</option>
              <option value="Corian Mandir">Corian Mandir</option>
              <option value="Custom">Custom</option>
            </select>
          </label>
          <label>Material
            <select class="select" id="new-p-material">
              <option value="Makrana Marble">Makrana Marble</option>
              <option value="Vietnam White">Vietnam White</option>
              <option value="Black Granite">Black Granite</option>
              <option value="Corian">Corian</option>
            </select>
          </label>
          <label>Dimensions / Size <input class="input" id="new-p-size" placeholder="e.g. 4ft x 2.5ft x 6ft"></label>
          <label>Price (₹) <input type="number" class="input" id="new-p-price" placeholder="e.g. 45000"></label>
          <label class="full">Product Photo
            <div style="display:flex;gap:.5rem">
              <input class="input" id="new-p-image" placeholder="Image URL or upload below">
              <button class="btn" id="btn-upload-new-img">Upload Photo</button>
              <button class="btn ai" id="btn-ai-vision-new" title="Scan photo with Groq Vision AI">✨ Vision AI Scan</button>
            </div>
          </label>
          <label class="full">Description <textarea class="textarea" id="new-p-desc" placeholder="Product details..."></textarea></label>
        </div>
        <div style="display:flex;gap:.5rem;margin-top:.8rem;justify-content:flex-end">
          <button class="btn primary" id="btn-save-new-product">Save Product</button>
          <button class="btn" id="btn-cancel-new-product">Cancel</button>
        </div>
      </div>

      <!-- Products List Table with Explicit EDIT Button -->
      <div style="max-height:55vh;overflow-y:auto">
        <table style="width:100%;border-collapse:collapse;font-size:.82rem">
          <thead>
            <tr style="background:var(--ink);color:var(--paper);text-align:left;position:sticky;top:0;z-index:2">
              <th style="padding:.6rem"><input type="checkbox" id="admin-select-all"></th>
              <th style="padding:.6rem">Image</th>
              <th style="padding:.6rem">Product Name</th>
              <th style="padding:.6rem">Category</th>
              <th style="padding:.6rem">Price</th>
              <th style="padding:.6rem;text-align:right">Actions</th>
            </tr>
          </thead>
          <tbody>
            ${state.products.map(p => `
              <tr style="border-bottom:1px solid var(--line)">
                <td style="padding:.6rem"><input type="checkbox" class="product-cb" data-id="${p.id}"></td>
                <td style="padding:.6rem"><img src="${p.image}" width="40" height="40" style="object-fit:cover;border-radius:4px" onerror="window.handleImgError(this)"></td>
                <td style="padding:.6rem"><strong>${p.name}</strong><br><span style="color:var(--muted);font-size:.72rem">${p.material}</span></td>
                <td style="padding:.6rem">${p.category}</td>
                <td style="padding:.6rem">₹${p.price ? p.price.toLocaleString('en-IN') : 'Request'}</td>
                <td style="padding:.6rem;text-align:right">
                  <button class="btn small primary" onclick="window.toggleEditRow('${p.id}')">✏️ Edit</button>
                  <button class="btn small" onclick="window.toggleFeatured('${p.id}')">${p.featured ? '★' : '☆'}</button>
                  <button class="btn small" onclick="window.toggleSold('${p.id}')">${p.sold ? 'Sold' : 'Avail'}</button>
                  <button class="btn small" onclick="window.duplicateProduct('${p.id}')">⧉</button>
                  <button class="btn small danger" onclick="window.deleteProduct('${p.id}')">✕</button>
                </td>
              </tr>

              <!-- In-Line Product Edit Drawer -->
              <tr id="edit-drawer-${p.id}" style="display:none;background:var(--stone)">
                <td colspan="6" style="padding:.8rem">
                  <div style="font-weight:700;margin-bottom:.5rem;font-family:var(--font-serif)">Edit Details for "${p.name}"</div>
                  <div class="form-grid" style="font-size:.8rem">
                    <label>Product Title <input class="input" id="edit-name-${p.id}" value="${(p.name || '').replace(/"/g, '&quot;')}"></label>
                    <label>Category
                      <select class="select" id="edit-cat-${p.id}">
                        <option value="Marble Temple" ${p.category === 'Marble Temple' ? 'selected' : ''}>Marble Temple</option>
                        <option value="Murti / Idol" ${p.category === 'Murti / Idol' ? 'selected' : ''}>Murti / Idol</option>
                        <option value="Corian Mandir" ${p.category === 'Corian Mandir' ? 'selected' : ''}>Corian Mandir</option>
                        <option value="Custom" ${p.category === 'Custom' ? 'selected' : ''}>Custom</option>
                      </select>
                    </label>
                    <label>Material
                      <select class="select" id="edit-mat-${p.id}">
                        <option value="Makrana Marble" ${p.material === 'Makrana Marble' ? 'selected' : ''}>Makrana Marble</option>
                        <option value="Vietnam White" ${p.material === 'Vietnam White' ? 'selected' : ''}>Vietnam White</option>
                        <option value="Black Granite" ${p.material === 'Black Granite' ? 'selected' : ''}>Black Granite</option>
                        <option value="Corian" ${p.material === 'Corian' ? 'selected' : ''}>Corian</option>
                      </select>
                    </label>
                    <label>Size / Dimensions <input class="input" id="edit-size-${p.id}" value="${(p.size || '').replace(/"/g, '&quot;')}"></label>
                    <label>Price (₹) <input type="number" class="input" id="edit-price-${p.id}" value="${p.price || 0}"></label>
                    <label class="full">Image URL
                      <div style="display:flex;gap:.4rem">
                        <input class="input" id="edit-img-${p.id}" value="${(p.image || '').replace(/"/g, '&quot;')}">
                        <button class="btn small" onclick="window.uploadEditImg('${p.id}')">Upload</button>
                        <button class="btn small ai" onclick="window.aiScanEditImg('${p.id}')">✨ AI Scan</button>
                      </div>
                    </label>
                    <label class="full">Description <textarea class="textarea" id="edit-desc-${p.id}">${p.description || ''}</textarea></label>
                  </div>
                  <div style="display:flex;gap:.5rem;margin-top:.6rem;justify-content:flex-end">
                    <button class="btn small primary" onclick="window.saveProductEdit('${p.id}')">💾 Save Changes</button>
                    <button class="btn small" onclick="window.toggleEditRow('${p.id}')">Cancel</button>
                  </div>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </div>

    <!-- TAB 2: PDF & FILE IMPORT / EXPORT SUITE -->
    <div class="admin-tab-content" id="tab-imports">
      <h4 style="font-family:var(--font-serif);margin:0 0 .8rem">📄 PDF Brochure & Catalog Import / Export Suite</h4>
      
      <!-- Export Options -->
      <div style="background:var(--paper);border:1px solid var(--line);border-radius:8px;padding:1rem;margin-bottom:1.2rem">
        <h5 style="margin:0 0 .5rem">Export Catalog Backup</h5>
        <div style="display:flex;gap:.5rem;flex-wrap:wrap">
          <button class="btn primary" id="btn-export-json">⬇ Export JSON Backup</button>
          <button class="btn" id="btn-export-csv">⬇ Export CSV Table</button>
          <button class="btn" id="btn-export-pdf-cat">⬇ Export PDF Catalog Sheet</button>
        </div>
      </div>

      <!-- PDF Image Extraction Tool -->
      <div style="background:var(--paper);border:1px solid var(--line);border-radius:8px;padding:1rem;margin-bottom:1.2rem">
        <h5 style="margin:0 0 .4rem">📥 PDF Brochure Image Extractor</h5>
        <p style="color:var(--muted);font-size:.82rem;margin:0 0 .8rem">Upload any catalog PDF file. Extracts all pages/photos directly in your browser using PDF.js.</p>
        
        <input type="file" id="pdf-file-input" accept="application/pdf" style="display:none">
        <button class="btn primary" id="btn-trigger-pdf-select">Select PDF Brochure File</button>

        <div id="pdf-progress-text" style="margin-top:.6rem;font-size:.82rem;color:var(--gold);font-weight:700"></div>

        <!-- Extracted PDF Images Selection Grid -->
        <div id="pdf-extracted-grid" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:.6rem;margin-top:1rem;max-height:280px;overflow-y:auto"></div>

        <div id="pdf-batch-actions" style="display:none;margin-top:1rem;gap:.5rem">
          <button class="btn primary" id="btn-import-pdf-products">✅ Batch Add Selected Photos to Catalog</button>
          <button class="btn" id="btn-import-pdf-gallery">🖼️ Add Selected Photos to Customer Gallery</button>
        </div>
      </div>

      <!-- JSON / CSV Import -->
      <div style="background:var(--paper);border:1px solid var(--line);border-radius:8px;padding:1rem">
        <h5 style="margin:0 0 .4rem">Import Inventory Backup</h5>
        <input type="file" id="json-file-input" accept=".json,.csv" style="display:none">
        <button class="btn" id="btn-trigger-json-select">Select JSON / CSV Backup File</button>
      </div>
    </div>

    <!-- TAB 3: GALLERY MANAGER -->
    <div class="admin-tab-content" id="tab-gallery">
      <h4 style="font-family:var(--font-serif);margin:0 0 .8rem">Customer Installation Gallery Manager</h4>
      <div style="display:flex;gap:.5rem;margin-bottom:1rem">
        <input class="input" id="new-gal-url" placeholder="Image URL or upload photo">
        <button class="btn" id="btn-upload-gal-photo">Upload Photo</button>
        <button class="btn primary" id="btn-add-gal-photo">+ Add to Gallery</button>
      </div>

      <div style="max-height:45vh;overflow-y:auto">
        ${state.gallery.map((img, i) => `
          <div style="display:flex;align-items:center;gap:.6rem;padding:.4rem 0;border-bottom:1px solid var(--line)">
            <img src="${img}" width="50" height="40" style="object-fit:cover;border-radius:4px" onerror="window.handleImgError(this)">
            <span style="flex:1;font-size:.75rem;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${img}</span>
            <button class="btn small" onclick="window.moveGallery(${i}, -1)">↑</button>
            <button class="btn small" onclick="window.moveGallery(${i}, 1)">↓</button>
            <button class="btn small danger" onclick="window.deleteGallery(${i})">✕</button>
          </div>
        `).join('')}
      </div>
    </div>

    <!-- TAB 4: SETTINGS -->
    <div class="admin-tab-content" id="tab-settings">
      <h4 style="font-family:var(--font-serif);margin:0 0 .8rem">Store & Contact Settings</h4>
      <div class="form-grid">
        <label>Shop Name <input class="input" id="set-shop" value="${state.settings.shopName || ''}"></label>
        <label>WhatsApp Number <input class="input" id="set-wa" value="${state.settings.whatsapp || ''}"></label>
        <label>Phone Number <input class="input" id="set-phone" value="${state.settings.phone || ''}"></label>
        <label>UPI ID <input class="input" id="set-upi" value="${state.settings.upiId || ''}"></label>
        <label class="full">Shop Address <input class="input" id="set-address" value="${state.settings.address || ''}"></label>
        <label class="full">Hero Headline <input class="input" id="set-hero-title" value="${state.settings.heroTitle || ''}"></label>
        <label class="full">Hero Sub-headline <input class="input" id="set-hero-sub" value="${state.settings.heroSub || ''}"></label>
      </div>
      <button class="btn primary" id="btn-save-settings" style="margin-top:1rem">💾 Save Store Settings</button>
    </div>

    <!-- TAB 5: SECURITY & 2FA -->
    <div class="admin-tab-content" id="tab-security">
      <h4 style="font-family:var(--font-serif);margin:0 0 .8rem">Two-Factor Authenticator (2FA / TOTP)</h4>
      <div id="totp-status-container">Checking 2FA status...</div>
    </div>
  `;

  // Diagnostic Live Connection Tester Listener
  document.getElementById('btn-run-diag-test')?.addEventListener('click', async () => {
    const out = document.getElementById('diag-test-output');
    if (!out) return;
    out.style.display = 'block';
    out.innerHTML = `🔌 Testing live connection to Cloudflare storage backend...`;

    const res = await testCloudflareSync();
    if (res.success) {
      out.style.borderColor = '#25d366';
      out.style.color = '#25d366';
      out.innerHTML = `
        <strong>${res.message}</strong><br>
        Storage Engine: <code>${res.storageEngine}</code><br>
        Your catalogue changes are now permanently saved on Cloudflare and synced across all browsers and devices!
      `;
    } else {
      out.style.borderColor = '#ff6b6b';
      out.style.color = '#ff6b6b';
      out.innerHTML = `
        <strong style="font-size:.9rem">❌ CONNECTION DIAGNOSTIC RESULT: NO CLOUDFLARE STORAGE BOUND!</strong><br>
        <p style="margin:.4rem 0">${res.message}</p>
        <strong>How to fix this in Cloudflare Dashboard (30 Seconds):</strong>
        <ol style="margin:.4rem 0;padding-left:1.2rem">
          <li>Open your Cloudflare Dashboard → Workers & Pages → Your Project (<code>mandirwale</code>).</li>
          <li>Click <strong>Settings</strong> → <strong>Functions</strong>.</li>
          <li>Scroll down to <strong>KV Namespace Bindings</strong> and click <strong>Add binding</strong>.</li>
          <li>Set Variable name to <strong><code>STATE_KV</code></strong> and select your KV namespace (or under R2 Bucket Bindings, set Variable name to <strong><code>BUCKET</code></strong> and select your R2 bucket).</li>
          <li>Click <strong>Save</strong>, then go to <strong>Deployments</strong> and click <strong>Retry deployment</strong> (or create new deployment).</li>
        </ol>
      `;
    }
  });

  // Attach Tab Switchers
  document.querySelectorAll('.admin-tabs button').forEach(btn => {
    btn.addEventListener('click', (e) => {
      document.querySelectorAll('.admin-tabs button').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.admin-tab-content').forEach(c => c.classList.remove('active'));
      e.target.classList.add('active');
      const tabId = `tab-${e.target.dataset.adminTab}`;
      document.getElementById(tabId)?.classList.add('active');
    });
  });

  // Logout
  document.getElementById('admin-logout-btn')?.addEventListener('click', () => {
    state.authToken = '';
    localStorage.removeItem('mandirwale_token');
    window.showToast('Logged out');
    renderAdminLogin();
  });

  // Save All State
  document.getElementById('btn-save-all-state')?.addEventListener('click', async () => {
    try {
      await saveState({
        products: state.products,
        gallery: state.gallery,
        settings: state.settings
      });
      await saveLocalStore({
        products: state.products,
        gallery: state.gallery,
        settings: state.settings
      });
      window.showToast('All catalogue data saved to Cloudflare!');
    } catch (e) {
      window.showToast(`Saved locally! (${e.message})`);
    }
  });

  // Save Store Settings
  document.getElementById('btn-save-settings')?.addEventListener('click', async () => {
    state.settings.shopName = document.getElementById('set-shop')?.value || '';
    state.settings.whatsapp = document.getElementById('set-wa')?.value || '';
    state.settings.phone = document.getElementById('set-phone')?.value || '';
    state.settings.upiId = document.getElementById('set-upi')?.value || '';
    state.settings.address = document.getElementById('set-address')?.value || '';
    state.settings.heroTitle = document.getElementById('set-hero-title')?.value || '';
    state.settings.heroSub = document.getElementById('set-hero-sub')?.value || '';

    saveLocalStore({ products: state.products, gallery: state.gallery, settings: state.settings });
    try {
      await saveState({ products: state.products, gallery: state.gallery, settings: state.settings });
      window.showToast('Store settings saved!');
    } catch (e) {
      window.showToast('Store settings saved locally!');
    }
  });

  // Add Product Form Toggle
  document.getElementById('btn-add-new-product')?.addEventListener('click', () => {
    const f = document.getElementById('add-product-form-container');
    if (f) f.style.display = 'block';
  });
  document.getElementById('btn-cancel-new-product')?.addEventListener('click', () => {
    const f = document.getElementById('add-product-form-container');
    if (f) f.style.display = 'none';
  });

  // Upload Photo
  document.getElementById('btn-upload-new-img')?.addEventListener('click', async () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = async () => {
      if (input.files?.[0]) {
        try {
          const res = await uploadImageFile(input.files[0]);
          document.getElementById('new-p-image').value = res.url;
          window.showToast('Photo uploaded successfully!');
        } catch (e) {
          const webp = await compressImageToWebP(input.files[0]);
          document.getElementById('new-p-image').value = webp;
          window.showToast('Photo saved locally (WebP compressed)');
        }
      }
    };
    input.click();
  });

  // Save New Product
  document.getElementById('btn-save-new-product')?.addEventListener('click', () => {
    const name = document.getElementById('new-p-name')?.value;
    if (!name) {
      window.showToast('Product title is required');
      return;
    }

    const newProd = {
      id: `p_${Date.now()}`,
      name,
      category: document.getElementById('new-p-category')?.value || 'Marble Temple',
      material: document.getElementById('new-p-material')?.value || 'Makrana Marble',
      size: document.getElementById('new-p-size')?.value || 'Custom',
      price: parseInt(document.getElementById('new-p-price')?.value, 10) || 0,
      image: document.getElementById('new-p-image')?.value || 'https://images.unsplash.com/photo-1609766857041-ed402ea8069a?q=80&w=800&auto=format&fit=crop',
      description: document.getElementById('new-p-desc')?.value || '',
      featured: false,
      sold: false
    };

    state.products.unshift(newProd);
    saveLocalStore({ products: state.products, gallery: state.gallery, settings: state.settings });
    renderAdminDashboard();
    window.renderCatalog();
    window.showToast(`Added "${name}" to catalog!`);
  });

  // PDF Importer Triggers
  document.getElementById('btn-trigger-pdf-select')?.addEventListener('click', () => {
    document.getElementById('pdf-file-input')?.click();
  });

  document.getElementById('pdf-file-input')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const progEl = document.getElementById('pdf-progress-text');
    if (progEl) progEl.textContent = 'Loading PDF.js engine...';

    try {
      pendingPdfImages = await extractImagesFromPDF(file, (curr, total) => {
        if (progEl) progEl.textContent = `Extracting page ${curr} of ${total}...`;
      });

      if (progEl) progEl.textContent = `Extracted ${pendingPdfImages.length} pages/images from PDF brochure!`;
      renderExtractedPdfGrid();
    } catch (err) {
      if (progEl) progEl.textContent = `PDF extraction error: ${err.message}`;
    }
  });

  // Export Buttons
  document.getElementById('btn-export-json')?.addEventListener('click', () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify({ products: state.products, settings: state.settings, gallery: state.gallery }, null, 2));
    downloadFile(dataStr, 'mandirwale_catalog_backup.json');
  });

  document.getElementById('btn-export-csv')?.addEventListener('click', () => {
    const csvRows = [
      ['ID', 'Name', 'Category', 'Material', 'Size', 'Price', 'Featured', 'Sold', 'Image', 'Description'],
      ...state.products.map(p => [p.id, p.name, p.category, p.material, p.size, p.price, p.featured, p.sold, p.image, p.description])
    ];
    const csvContent = "data:text/csv;charset=utf-8," + csvRows.map(e => e.map(val => `"${String(val || '').replace(/"/g, '""')}"`).join(",")).join("\n");
    downloadFile(csvContent, 'mandirwale_products.csv');
  });

  initTotpSection();
}

function renderExtractedPdfGrid() {
  const grid = document.getElementById('pdf-extracted-grid');
  const actions = document.getElementById('pdf-batch-actions');
  if (!grid || !actions) return;

  grid.innerHTML = pendingPdfImages.map((img, i) => `
    <div style="position:relative;border:1px solid var(--line);border-radius:6px;overflow:hidden;background:#fff">
      <img src="${img.dataUrl}" style="width:100%;height:90px;object-fit:cover" onerror="window.handleImgError(this)">
      <div style="padding:.3rem;font-size:.65rem;text-align:center">Page ${img.pageNum}</div>
    </div>
  `).join('');

  actions.style.display = pendingPdfImages.length > 0 ? 'flex' : 'none';

  document.getElementById('btn-import-pdf-products')?.addEventListener('click', () => {
    pendingPdfImages.forEach((img, i) => {
      state.products.unshift({
        id: `p_pdf_${Date.now()}_${i}`,
        name: `Mandir Item (PDF Page ${img.pageNum})`,
        category: 'Marble Temple',
        material: 'Makrana Marble',
        size: 'Custom',
        price: 0,
        image: img.dataUrl,
        description: 'Extracted from catalog PDF brochure.',
        featured: false,
        sold: false
      });
    });
    window.showToast(`Imported ${pendingPdfImages.length} images from PDF into catalog!`);
    window.renderCatalog();
  });
}

function downloadFile(dataUri, filename) {
  const a = document.createElement('a');
  a.href = dataUri;
  a.download = filename;
  a.click();
}

async function initTotpSection() {
  const container = document.getElementById('totp-status-container');
  if (!container) return;

  const status = await getTotpStatus();
  if (status.totpEnabled) {
    container.innerHTML = `
      <div style="background:rgba(37,211,102,.1);border:1px solid #25d366;padding:1rem;border-radius:6px">
        <strong>✅ 2FA TOTP Authenticator is ENABLED</strong>
        <p style="font-size:.82rem;margin:.3rem 0 .8rem">Your admin dashboard is secured with Google Authenticator.</p>
        <button class="btn danger small" id="btn-disable-2fa">Disable 2FA</button>
      </div>
    `;
    document.getElementById('btn-disable-2fa')?.addEventListener('click', async () => {
      await disableTotp();
      window.showToast('2FA disabled');
      initTotpSection();
    });
  } else {
    container.innerHTML = `
      <div style="background:var(--paper);border:1px solid var(--line);padding:1rem;border-radius:6px">
        <strong>⚠️ 2FA Authenticator is currently DISABLED</strong>
        <p style="font-size:.82rem;margin:.3rem 0 .8rem">Secure your admin panel using Google Authenticator or Authy.</p>
        <button class="btn primary small" id="btn-enable-2fa">Setup 2FA Authenticator</button>
        <div id="totp-setup-area" style="margin-top:1rem;display:none"></div>
      </div>
    `;
    document.getElementById('btn-enable-2fa')?.addEventListener('click', async () => {
      const setup = await setupTotp();
      const area = document.getElementById('totp-setup-area');
      if (!area) return;

      area.style.display = 'block';
      area.innerHTML = `
        <div style="font-size:.8rem">
          <p>Scan QR in Authenticator app or enter Secret Key: <code>${setup.secret}</code></p>
          <img src="https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(setup.uri)}" style="border:1px solid var(--line);border-radius:6px;padding:.4rem">
          <div style="display:flex;gap:.5rem;margin-top:.6rem">
            <input class="input" id="confirm-totp-code" placeholder="Enter 6-digit code">
            <button class="btn primary small" id="btn-confirm-2fa">Verify & Activate</button>
          </div>
        </div>
      `;

      document.getElementById('btn-confirm-2fa')?.addEventListener('click', async () => {
        const code = document.getElementById('confirm-totp-code')?.value;
        try {
          await confirmTotp(setup.secret, code);
          window.showToast('2FA Authenticator activated!');
          initTotpSection();
        } catch (e) {
          window.showToast(`2FA Activation Error: ${e.message}`);
        }
      });
    });
  }
}

// Global helper functions attached to window for inline onclicks
window.toggleEditRow = (id) => {
  const row = document.getElementById(`edit-drawer-${id}`);
  if (row) {
    row.style.display = row.style.display === 'none' ? 'table-row' : 'none';
  }
};

window.saveProductEdit = (id) => {
  const p = state.products.find(item => item.id === id);
  if (!p) return;

  p.name = document.getElementById(`edit-name-${id}`)?.value || p.name;
  p.category = document.getElementById(`edit-cat-${id}`)?.value || p.category;
  p.material = document.getElementById(`edit-mat-${id}`)?.value || p.material;
  p.size = document.getElementById(`edit-size-${id}`)?.value || p.size;
  p.price = parseInt(document.getElementById(`edit-price-${id}`)?.value, 10) || 0;
  p.image = document.getElementById(`edit-img-${id}`)?.value || p.image;
  p.description = document.getElementById(`edit-desc-${id}`)?.value || p.description;

  saveLocalStore({ products: state.products, gallery: state.gallery, settings: state.settings });
  renderAdminDashboard();
  window.renderCatalog();
  window.showToast(`Saved changes for "${p.name}"!`);
};

window.uploadEditImg = (id) => {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'image/*';
  input.onchange = async () => {
    if (input.files?.[0]) {
      try {
        const res = await uploadImageFile(input.files[0]);
        document.getElementById(`edit-img-${id}`).value = res.url;
        window.showToast('Photo uploaded!');
      } catch (e) {
        const webp = await compressImageToWebP(input.files[0]);
        document.getElementById(`edit-img-${id}`).value = webp;
        window.showToast('Photo compressed locally');
      }
    }
  };
  input.click();
};

window.aiScanEditImg = async (id) => {
  const imgUrl = document.getElementById(`edit-img-${id}`)?.value;
  if (!imgUrl) {
    window.showToast('Please upload or enter an image URL first!');
    return;
  }

  try {
    const aiData = await describeImageWithAI(imgUrl);
    if (aiData.name) document.getElementById(`edit-name-${id}`).value = aiData.name;
    if (aiData.category) document.getElementById(`edit-cat-${id}`).value = aiData.category;
    if (aiData.material) document.getElementById(`edit-mat-${id}`).value = aiData.material;
    if (aiData.size) document.getElementById(`edit-size-${id}`).value = aiData.size;
    if (aiData.price) document.getElementById(`edit-price-${id}`).value = aiData.price;
    if (aiData.desc) document.getElementById(`edit-desc-${id}`).value = aiData.desc;
    window.showToast('AI auto-filled product details!');
  } catch (e) {
    window.showToast(`Vision AI error: ${e.message}`);
  }
};

window.toggleFeatured = (id) => {
  const p = state.products.find(item => item.id === id);
  if (p) {
    p.featured = !p.featured;
    renderAdminDashboard();
    window.renderCatalog();
  }
};

window.toggleSold = (id) => {
  const p = state.products.find(item => item.id === id);
  if (p) {
    p.sold = !p.sold;
    renderAdminDashboard();
    window.renderCatalog();
  }
};

window.duplicateProduct = (id) => {
  const p = state.products.find(item => item.id === id);
  if (p) {
    state.products.unshift({
      ...p,
      id: `p_dup_${Date.now()}`,
      name: `${p.name} (Copy)`
    });
    renderAdminDashboard();
    window.renderCatalog();
  }
};

window.deleteProduct = (id) => {
  state.products = state.products.filter(item => item.id !== id);
  renderAdminDashboard();
  window.renderCatalog();
};

window.moveGallery = (index, delta) => {
  const target = index + delta;
  if (target >= 0 && target < state.gallery.length) {
    const item = state.gallery.splice(index, 1)[0];
    state.gallery.splice(target, 0, item);
    saveLocalStore({ products: state.products, gallery: state.gallery, settings: state.settings });
    renderAdminDashboard();
  }
};

window.deleteGallery = (index) => {
  state.gallery.splice(index, 1);
  saveLocalStore({ products: state.products, gallery: state.gallery, settings: state.settings });
  renderAdminDashboard();
};
