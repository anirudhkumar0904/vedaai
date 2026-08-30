'use client';

import type { PageImage } from './types';

let MAX_EDGE = 1500;

/** Set from /api/limits: Groq's token budget needs much smaller pages. */
export function setMaxEdge(px: number) {
  if (Number.isFinite(px) && px >= 400) MAX_EDGE = px;
}

async function loadPdfjs() {
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjs.version}/pdf.worker.min.mjs`;
  return pdfjs;
}

function drawToDataUrl(canvas: HTMLCanvasElement) {
  return canvas.toDataURL('image/jpeg', 0.8);
}

async function rasterisePdf(file: File, start: number, onPage: () => void): Promise<PageImage[]> {
  const pdfjs = await loadPdfjs();
  const buf = await file.arrayBuffer();
  const doc = await pdfjs.getDocument({ data: buf }).promise;
  const out: PageImage[] = [];

  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const base = page.getViewport({ scale: 1 });
    const scale = Math.min(MAX_EDGE / Math.max(base.width, base.height), 2.5);
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport }).promise;
    out.push({
      page: start + i - 1,
      dataUrl: drawToDataUrl(canvas),
      width: canvas.width,
      height: canvas.height,
    });
    onPage();
  }
  return out;
}

async function rasteriseImage(file: File, page: number): Promise<PageImage> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error(`Could not read ${file.name}`));
      el.src = url;
    });
    const scale = Math.min(1, MAX_EDGE / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return { page, dataUrl: drawToDataUrl(canvas), width: canvas.width, height: canvas.height };
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Everything becomes a page bitmap before it reaches the model. That way the
 * boxes the model returns are in the same space as the image the teacher sees,
 * and a highlight can never drift because of a PDF text layer.
 */
export async function rasterise(files: File[], onPage: () => void = () => {}): Promise<PageImage[]> {
  const sorted = [...files].sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' })
  );
  const pages: PageImage[] = [];
  for (const file of sorted) {
    if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
      pages.push(...(await rasterisePdf(file, pages.length + 1, onPage)));
    } else {
      pages.push(await rasteriseImage(file, pages.length + 1));
      onPage();
    }
  }
  if (!pages.length) throw new Error('No readable pages found in that upload.');
  return pages;
}
