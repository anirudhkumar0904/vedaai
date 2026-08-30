'use client';

import type { AnswerBlock, PageImage, Region } from './types';

/**
 * Language models are good at reading a page and bad at measuring it. OpenAI's
 * own guidance is to not make a VLM responsible for precise localisation, and
 * GPT models fail box tests that Gemini and Qwen pass.
 *
 * So the model decides *which* answer is where, and this decides the exact
 * rectangle: the page bitmap already contains the ground truth of where ink
 * sits. We find the horizontal bands of writing, then snap the model's rough
 * box outward to the band edges it overlaps. Nothing here is a guess.
 */

const PROFILE_WIDTH = 400;

type Band = { top: number; bottom: number }; // percentages of page height

type Profile = {
  bands: Band[];
  /** ink column extents per profile row, as percentages of page width */
  rows: { first: number; last: number }[];
  height: number;
};

const cache = new Map<number, Profile | null>();

function measure(page: PageImage): Promise<Profile | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onerror = () => resolve(null);
    img.onload = () => {
      try {
        const w = PROFILE_WIDTH;
        const h = Math.max(1, Math.round((img.naturalHeight / img.naturalWidth) * w));
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const ctx = c.getContext('2d', { willReadFrequently: true })!;
        ctx.drawImage(img, 0, 0, w, h);
        const data = ctx.getImageData(0, 0, w, h).data;

        // Luminance per pixel, and the page background as the brightest mode.
        const lum = new Float32Array(w * h);
        const hist = new Uint32Array(256);
        for (let i = 0, p = 0; i < data.length; i += 4, p++) {
          const l = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
          lum[p] = l;
          hist[Math.min(255, Math.max(0, Math.round(l)))]++;
        }
        let bg = 255;
        let best = 0;
        for (let v = 255; v >= 0; v--) {
          if (hist[v] > best) {
            best = hist[v];
            bg = v;
          }
        }
        // Ruled lines and margin rules are far lighter than pen; this cut keeps pen only.
        const cut = Math.max(40, bg - 70);

        // A column dark down most of the page is a printed rule or a margin
        // line, not writing. Real scanned ruled paper has strong ones.
        const isRule = new Uint8Array(w);
        for (let x = 0; x < w; x++) {
          let dark = 0;
          for (let y = 0; y < h; y++) if (lum[y * w + x] < cut) dark++;
          if (dark > h * 0.5) isRule[x] = 1;
        }

        const rows: Profile['rows'] = [];
        const inked: boolean[] = [];
        for (let y = 0; y < h; y++) {
          let first = -1;
          let last = -1;
          let count = 0;
          for (let x = 0; x < w; x++) {
            if (isRule[x]) continue;
            if (lum[y * w + x] < cut) {
              count++;
              if (first < 0) first = x;
              last = x;
            }
          }
          // A couple of stray dark pixels is noise, not a line of writing.
          inked.push(count >= 3);
          rows.push(
            first < 0
              ? { first: -1, last: -1 }
              : { first: (first / w) * 100, last: ((last + 1) / w) * 100 }
          );
        }

        // Group inked rows into bands, tolerating small gaps within a line.
        const gapTolerance = Math.max(2, Math.round(h * 0.006));
        const bands: Band[] = [];
        let start = -1;
        let gap = 0;
        for (let y = 0; y < h; y++) {
          if (inked[y]) {
            if (start < 0) start = y;
            gap = 0;
          } else if (start >= 0) {
            gap++;
            if (gap > gapTolerance) {
              bands.push({ top: (start / h) * 100, bottom: ((y - gap + 1) / h) * 100 });
              start = -1;
              gap = 0;
            }
          }
        }
        if (start >= 0) bands.push({ top: (start / h) * 100, bottom: 100 });

        resolve({ bands, rows, height: h });
      } catch {
        resolve(null);
      }
    };
    img.src = page.dataUrl;
  });
}

async function profileFor(page: PageImage): Promise<Profile | null> {
  if (!cache.has(page.page)) cache.set(page.page, await measure(page));
  return cache.get(page.page) ?? null;
}

function snapRegion(region: Region, p: Profile): Region | null {
  const bottom = region.y + region.h;

  // Bands the model's box actually touches. A band counts if it overlaps at
  // all, so a box that clips the first or last line still captures it whole.
  const touched = p.bands.filter((b) => b.bottom > region.y && b.top < bottom);
  if (!touched.length) return null;

  const top = Math.min(...touched.map((b) => b.top));
  const base = Math.max(...touched.map((b) => b.bottom));

  // Horizontal extent of ink across exactly those rows.
  const y0 = Math.floor((top / 100) * p.height);
  const y1 = Math.ceil((base / 100) * p.height);
  let left = 100;
  let right = 0;
  for (let y = y0; y < Math.min(y1, p.rows.length); y++) {
    const r = p.rows[y];
    if (r.first < 0) continue;
    if (r.first < left) left = r.first;
    if (r.last > right) right = r.last;
  }
  if (right <= left) return null;

  const pad = 0.8;
  const x = Math.max(0, left - pad);
  const yy = Math.max(0, top - pad);
  return {
    page: region.page,
    x,
    y: yy,
    w: Math.min(100 - x, right - left + pad * 2),
    h: Math.min(100 - yy, base - top + pad * 2),
  };
}

/**
 * Refines every region against its page. Regions the profile can't corroborate
 * are left exactly as the model returned them.
 */
export async function snapAnswers(
  answers: AnswerBlock[],
  pages: PageImage[]
): Promise<AnswerBlock[]> {
  cache.clear();
  const byPage = new Map(pages.map((p) => [p.page, p]));

  return Promise.all(
    answers.map(async (a) => {
      const regions = await Promise.all(
        a.regions.map(async (r) => {
          const page = byPage.get(r.page);
          if (!page) return r;
          const p = await profileFor(page);
          if (!p) return r;
          return snapRegion(r, p) ?? r;
        })
      );
      return { ...a, regions };
    })
  );
}
