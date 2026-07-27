// js/pdf-importer.js — Client-Side PDF Brochure Image Extractor & Bulk Importer

import { compressImageToWebP } from './state.js';

let pdfjsLoaded = false;

export async function ensurePDFJS() {
  if (pdfjsLoaded && window.pdfjsLib) return window.pdfjsLib;

  return new Promise((resolve, reject) => {
    if (window.pdfjsLib) {
      pdfjsLoaded = true;
      resolve(window.pdfjsLib);
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
    script.onload = () => {
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
      pdfjsLoaded = true;
      resolve(window.pdfjsLib);
    };
    script.onerror = () => reject(new Error('Failed to load PDF.js library'));
    document.head.appendChild(script);
  });
}

export async function extractImagesFromPDF(pdfFile, progressCallback) {
  const pdfjs = await ensurePDFJS();
  const arrayBuffer = await pdfFile.arrayBuffer();
  const pdf = await pdfjs.getDocument({ data: arrayBuffer }).promise;
  const numPages = pdf.numPages;

  const extractedImages = [];

  for (let pageNum = 1; pageNum <= numPages; pageNum++) {
    if (progressCallback) progressCallback(pageNum, numPages);

    const page = await pdf.getPage(pageNum);
    const viewport = page.getViewport({ scale: 1.5 });

    const canvas = document.createElement('canvas');
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    const ctx = canvas.getContext('2d');

    await page.render({ canvasContext: ctx, viewport }).promise;

    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
    const webpUrl = await compressImageToWebP(dataUrl, 1000, 0.82);

    extractedImages.push({
      id: `pdf_img_${pageNum}_${Date.now()}`,
      pageNum,
      dataUrl: webpUrl,
      selected: true
    });
  }

  return extractedImages;
}
