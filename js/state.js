// js/state.js — Bulletproof State Management Engine with IndexedDB & WebP Compression

const DB_NAME = 'mandirwale_db';
const DB_VERSION = 1;

let dbPromise = null;

// Initial default catalogue dataset with reliable high-quality image URLs
export const DEFAULT_STATE = {
  products: [
    {
      id: 'p1',
      name: 'Carved White Marble Mandir for Home',
      category: 'Marble Temple',
      material: 'Makrana Marble',
      size: '4ft x 2.5ft x 6ft',
      price: 65000,
      featured: true,
      sold: false,
      image: 'https://images.unsplash.com/photo-1609766857041-ed402ea8069a?q=80&w=800&auto=format&fit=crop',
      description: 'Exquisite hand-carved white marble temple crafted by Delhi master artisans. Features intricate peacock pillars, dome shikhara, and spacious inner sanctum.'
    },
    {
      id: 'p2',
      name: 'Lord Ganesha Divine Marble Statue',
      category: 'Murti / Idol',
      material: 'Vietnam White',
      size: '24 Inches',
      price: 28000,
      featured: true,
      sold: false,
      image: 'https://images.unsplash.com/photo-1567591407026-0e7825b4221a?q=80&w=800&auto=format&fit=crop',
      description: 'Hand-painted premium Vietnam white marble Ganesh murti with gold leaf gilding and serene facial expression.'
    },
    {
      id: 'p3',
      name: 'Modern Corian LED Backlit Mandir',
      category: 'Corian Mandir',
      material: 'Corian',
      size: '3.5ft x 2ft x 5ft',
      price: 45000,
      featured: false,
      sold: false,
      image: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?q=80&w=800&auto=format&fit=crop',
      description: 'Seamless modern Corian mandir featuring laser-cut CNC om lattice work with warm multi-mode LED backlighting.'
    },
    {
      id: 'p4',
      name: 'Black Granite Shivling with Nandi',
      category: 'Murti / Idol',
      material: 'Black Granite',
      size: '18 Inches',
      price: 18500,
      featured: false,
      sold: false,
      image: 'https://images.unsplash.com/photo-1544717305-2782549b5136?q=80&w=800&auto=format&fit=crop',
      description: 'Polished black granite Shivling set complete with carved Nandi and brass jalabhishek vessel.'
    }
  ],
  gallery: [
    'https://images.unsplash.com/photo-1609766857041-ed402ea8069a?q=80&w=800&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?q=80&w=800&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1544717305-2782549b5136?q=80&w=800&auto=format&fit=crop'
  ],
  settings: {
    shopName: 'Jainson Marble',
    phone: '+918010631117',
    whatsapp: '918010631117',
    address: 'B76, Mangolpur Kalan Marble Market, Delhi - 110083',
    upiId: '8010631117@upi',
    heroTitle: 'Handcrafted Marble Mandirs & Divine Murtis',
    heroSub: 'Crafted by Master Artisans in Delhi. Delivered safely across India.',
    heroImg: 'https://images.unsplash.com/photo-1609766857041-ed402ea8069a?q=80&w=800&auto=format&fit=crop',
    galEyebrow: 'REAL INSTALLATIONS',
    galHeadline: 'Delivered to Devotees Nationwide',
    galSub: 'Explore genuine home mandir setups crafted and installed by our artisans.'
  }
};

// Application reactive state container
export const state = {
  products: [],
  gallery: [],
  settings: {},
  cart: [],
  authToken: localStorage.getItem('mandirwale_token') || '',
  activeTab: 'all',
  activeMaterial: 'all',
  searchQuery: '',
  sortBy: 'featured',
  currentPage: 1,
  pageSize: 16 // Increased per page items to 16
};

// ── IndexedDB Engine ──────────────────────────────────────────────────────────
function initDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains('store')) {
        db.createObjectStore('store');
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

export async function loadLocalStore() {
  try {
    const db = await initDB();
    return new Promise((resolve) => {
      const tx = db.transaction('store', 'readonly');
      const req = tx.objectStore('store').get('app_state');
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    });
  } catch { return null; }
}

export async function saveLocalStore(data) {
  try {
    const db = await initDB();
    return new Promise((resolve) => {
      const tx = db.transaction('store', 'readwrite');
      tx.objectStore('store').put(data, 'app_state');
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    });
  } catch { return false; }
}

// ── WebP Image Compression Helper ───────────────────────────────────────────
export function compressImageToWebP(fileOrDataUrl, maxWidth = 1000, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      let w = img.width;
      let h = img.height;
      if (w > maxWidth) {
        h = Math.round((h * maxWidth) / w);
        w = maxWidth;
      }
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, w, h);
      const webpUrl = canvas.toDataURL('image/webp', quality);
      resolve(webpUrl);
    };
    img.onerror = (e) => reject(e);
    if (typeof fileOrDataUrl === 'string') {
      img.src = fileOrDataUrl;
    } else {
      const reader = new FileReader();
      reader.onload = (ev) => { img.src = ev.target.result; };
      reader.readAsDataURL(fileOrDataUrl);
    }
  });
}
