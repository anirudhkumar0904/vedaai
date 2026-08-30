import type { Region } from './types';

export type Provider = 'gemini' | 'groq' | 'openai';

export const PROVIDER: Provider =
  (process.env.AI_PROVIDER as Provider) ||
  (process.env.OPENAI_API_KEY ? 'openai' : process.env.GROQ_API_KEY ? 'groq' : 'gemini');

/**
 * Groq's vision models accept only a handful of images per request
 * (qwen3.6-27b: 5, qwen3.8-27b: 3), so batching is capped by count, not just
 * payload size. Gemini has no comparable limit.
 */
/**
 * Groq's free tier allows 8,000 tokens per minute and bills roughly 10k tokens
 * for a full-page image at 1500px, so a single page blows the budget. Pages go
 * up one at a time and much smaller; the extra requests are paced below.
 */
export const MAX_IMAGES_PER_REQUEST = PROVIDER === 'groq' ? 1 : PROVIDER === 'openai' ? 6 : 8;

/** Longest edge of a rasterised page, in pixels, before it is sent. */
export const MAX_IMAGE_EDGE = PROVIDER === 'groq' ? 900 : 1500;

/**
 * The two providers were trained on different box conventions:
 *   Gemini  → [ymin, xmin, ymax, xmax], normalised 0–1000
 *   Qwen-VL → [x1, y1, x2, y2], often absolute pixels of the resized image
 * Prompts state the expected order per provider; parsing then verifies it
 * rather than trusting it.
 */
export const BOX_FORMAT =
  PROVIDER === 'gemini'
    ? 'Coordinates are [ymin, xmin, ymax, xmax], each 0-1000, normalised against the page they are on.'
    : // OpenAI's own guidance is to pin a strict contract and a fixed space.
      // Qwen-VL takes the same order, so the two share this wording.
      'Coordinates are [x_min, y_min, x_max, y_max] in a fixed 0-999 space with the origin at the TOP-LEFT of the page. x runs left to right, y runs top to bottom. Do not return pixel values. An approximate box is fine — it is refined afterwards — but the vertical span must cover every line of the answer.';

export type ImageInput = { dataUrl: string; width: number; height: number };

// ---------------------------------------------------------------- transport

async function callGemini(system: string, text: string, images: ImageInput[], temperature: number) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error('GEMINI_API_KEY is not set on the server.');
  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

  const parts: any[] = [{ text }];
  images.forEach((img, i) => {
    const m = /^data:([^;]+);base64,(.*)$/s.exec(img.dataUrl);
    if (!m) throw new Error('Page image is not a base64 data URL');
    parts.push({ text: `--- PAGE ${i + 1} ---` });
    parts.push({ inline_data: { mime_type: m[1], data: m[2] } });
  });

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: 'user', parts }],
        generationConfig: { temperature, responseMimeType: 'application/json', maxOutputTokens: 32768 },
      }),
    }
  );
  if (!res.ok)
    return {
      ok: false as const,
      status: res.status,
      body: await res.text(),
      retryAfter: res.headers.get('retry-after'),
    };
  const json = await res.json();
  return {
    ok: true as const,
    text: (json?.candidates?.[0]?.content?.parts ?? []).map((p: any) => p.text ?? '').join(''),
  };
}

async function callGroq(system: string, text: string, images: ImageInput[], temperature: number) {
  const key = process.env.GROQ_API_KEY;
  if (!key) throw new Error('GROQ_API_KEY is not set on the server.');
  const model = process.env.GROQ_MODEL || 'qwen/qwen3.6-27b';

  if (images.length > 5)
    throw new Error(`Groq vision accepts at most 5 images per request, got ${images.length}.`);

  const content: any[] = [{ type: 'text', text }];
  images.forEach((img, i) => {
    content.push({ type: 'text', text: `--- PAGE ${i + 1} (${img.width}x${img.height} px) ---` });
    content.push({ type: 'image_url', image_url: { url: img.dataUrl } });
  });

  const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content },
      ],
      temperature,
      max_completion_tokens: 16384,
      response_format: { type: 'json_object' },
    }),
  });
  if (!res.ok)
    return {
      ok: false as const,
      status: res.status,
      body: await res.text(),
      retryAfter: res.headers.get('retry-after'),
    };
  const json = await res.json();
  return { ok: true as const, text: json?.choices?.[0]?.message?.content ?? '' };
}

async function callOpenAI(system: string, text: string, images: ImageInput[], temperature: number) {
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw new Error('OPENAI_API_KEY is not set on the server.');
  const model = process.env.OPENAI_MODEL || 'gpt-5.4';

  const content: any[] = [{ type: 'text', text }];
  images.forEach((img, i) => {
    content.push({ type: 'text', text: `--- PAGE ${i + 1} (${img.width}x${img.height} px) ---` });
    content.push({ type: 'image_url', image_url: { url: img.dataUrl, detail: 'high' } });
  });

  const body: any = {
    model,
    messages: [
      { role: 'system', content: system },
      { role: 'user', content },
    ],
    // GPT-5 series are reasoning models: they take max_completion_tokens and
    // reject any temperature other than the default, so it is omitted.
    max_completion_tokens: 32768,
    response_format: { type: 'json_object' },
  };

  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
    body: JSON.stringify(body),
  });
  if (!res.ok)
    return {
      ok: false as const,
      status: res.status,
      body: await res.text(),
      retryAfter: res.headers.get('retry-after'),
    };
  const json = await res.json();
  return { ok: true as const, text: json?.choices?.[0]?.message?.content ?? '' };
}

export async function callModel(
  system: string,
  text: string,
  images: ImageInput[] = [],
  temperature = 0
): Promise<any> {
  let lastErr = '';
  for (let attempt = 0; attempt < 3; attempt++) {
    const r =
      PROVIDER === 'openai'
        ? await callOpenAI(system, text, images, temperature)
        : PROVIDER === 'groq'
          ? await callGroq(system, text, images, temperature)
          : await callGemini(system, text, images, temperature);

    if (r.ok) {
      if (!r.text) throw new Error('The model returned an empty response.');
      return parseJson(r.text);
    }

    lastErr = r.body;
    if (r.status === 429 || r.status >= 500) {
      // Per-minute token limits need a real wait, not a short backoff. Providers
      // say how long in retry-after; fall back to a full window if they don't.
      const stated = Number(r.retryAfter);
      const wait =
        Number.isFinite(stated) && stated > 0
          ? Math.min(stated * 1000 + 500, 70_000)
          : r.status === 429
            ? 62_000
            : 1500 * (attempt + 1);
      await new Promise((s) => setTimeout(s, wait));
      continue;
    }
    break;
  }
  throw new Error(friendly(lastErr));
}

/** Turns provider error envelopes into something a person can act on. */
function friendly(body: string) {
  let msg = body;
  try {
    const j = JSON.parse(body);
    msg = j?.error?.message ?? body;
  } catch {
    /* keep the raw body */
  }
  if (/rate.?limit|tokens per minute|TPM/i.test(msg))
    return `${PROVIDER} rate limit reached: ${msg.slice(0, 220)} — the free tier allows only a small number of tokens per minute, and page images are large. Either wait and retry, upgrade the plan, or switch AI_PROVIDER.`;
  if (/invalid[_ ]api[_ ]key|Incorrect API key|401/i.test(msg))
    return `${PROVIDER} rejected the API key. Check that the key in .env.local belongs to ${PROVIDER} and that the server was restarted.`;
  return `${PROVIDER} request failed: ${msg.slice(0, 300)}`;
}

function parseJson(raw: string) {
  let t = raw.trim();
  // Reasoning-mode models can prefix a <think> block before the JSON.
  t = t.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  if (t.startsWith('```')) t = t.replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  try {
    return JSON.parse(t);
  } catch {
    const start = t.search(/[[{]/);
    const end = Math.max(t.lastIndexOf(']'), t.lastIndexOf('}'));
    if (start >= 0 && end > start) return JSON.parse(t.slice(start, end + 1));
    throw new Error('Could not read JSON from the model response.');
  }
}

// ---------------------------------------------------------------- geometry

/**
 * Converts whatever the model returned into percentages of the page. The scale
 * is inferred rather than assumed, because vision models routinely ignore the
 * requested range and emit pixels or 0–1 floats instead.
 */
export function toRegion(
  page: number,
  box: unknown,
  dims?: { width: number; height: number }
): Region | null {
  if (!Array.isArray(box) || box.length !== 4) return null;
  const n = box.map(Number);
  if (n.some((v) => !Number.isFinite(v))) return null;

  let [a, b, c, d] = n;
  let x1: number, y1: number, x2: number, y2: number;
  if (PROVIDER === 'gemini') [y1, x1, y2, x2] = [a, b, c, d];
  else [x1, y1, x2, y2] = [a, b, c, d];

  const peak = Math.max(x1, y1, x2, y2);
  let sx: number, sy: number;
  if (peak <= 1.5) {
    sx = sy = 100; // 0–1 floats
  } else if (peak <= 1000 || !dims) {
    sx = sy = 0.1; // 0–999/0–1000, the requested scale
  } else {
    sx = 100 / dims.width; // absolute pixels
    sy = 100 / dims.height;
  }

  let X1 = x1 * sx,
    X2 = x2 * sx,
    Y1 = y1 * sy,
    Y2 = y2 * sy;
  if (X2 < X1) [X1, X2] = [X2, X1];
  if (Y2 < Y1) [Y1, Y2] = [Y2, Y1];

  const x = Math.max(0, Math.min(99, X1));
  const y = Math.max(0, Math.min(99, Y1));
  const w = Math.max(1, Math.min(100 - x, X2 - X1));
  const h = Math.max(1, Math.min(100 - y, Y2 - Y1));
  return { page, x, y, w, h };
}
