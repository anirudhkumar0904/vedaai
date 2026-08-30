'use client';

import { rasterise, setMaxEdge } from './rasterize';
import { snapAnswers } from './snap';
import type { AnswerBlock, PageImage, Question, Result, Stage } from './types';

/** Serverless request bodies are capped well below 5 MB. */
const BATCH_BYTES = 3_200_000;

/**
 * Groq's vision models accept only 3-5 images per request, so batches are
 * capped by image count as well as payload size. The limit is read from the
 * server once, because only the server knows which provider is configured.
 */
let maxImages = 3;
let provider = 'gemini';
async function loadLimits() {
  try {
    const res = await fetch('/api/limits');
    if (res.ok) {
      const j = await res.json();
      if (typeof j?.maxImagesPerRequest === 'number') maxImages = j.maxImagesPerRequest;
      if (typeof j?.maxImageEdge === 'number') setMaxEdge(j.maxImageEdge);
      if (typeof j?.provider === 'string') provider = j.provider;
    }
  } catch {
    /* keep the conservative defaults */
  }
}

/**
 * Groq's free tier resets its token budget every minute, so consecutive vision
 * calls have to be spaced or the second one is rejected outright. The wait is
 * reported rather than hidden, because it is long.
 */
async function pace(report: (p: Progress) => void, stage: Stage, percent: number, done: number) {
  if (provider !== 'groq' || done === 0) return;
  const SECONDS = 62;
  for (let left = SECONDS; left > 0; left--) {
    report({
      stage,
      percent,
      note: `Waiting ${left}s for the Groq free-tier token budget to reset`,
    });
    await new Promise((r) => setTimeout(r, 1000));
  }
}

function batch(pages: PageImage[], overlap = 0): PageImage[][] {
  const groups: PageImage[][] = [];
  let current: PageImage[] = [];
  let size = 0;
  for (const p of pages) {
    const bytes = p.dataUrl.length;
    const full = current.length >= maxImages || (current.length > 0 && size + bytes > BATCH_BYTES);
    if (full) {
      groups.push(current);
      current = overlap ? current.slice(-overlap) : [];
      size = current.reduce((s, x) => s + x.dataUrl.length, 0);
    }
    current.push(p);
    size += bytes;
  }
  if (current.length) groups.push(current);
  return groups;
}

const asInput = (pages: PageImage[]) =>
  pages.map((p) => ({ dataUrl: p.dataUrl, width: p.width, height: p.height }));

async function post(path: string, body: unknown) {
  const res = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json?.error || `Request to ${path} failed.`);
  return json;
}

export type Progress = { stage: Stage; percent: number; note: string };

export async function run(
  questionFiles: File[],
  answerFiles: File[],
  report: (p: Progress) => void
): Promise<Result> {
  await loadLimits();
  report({ stage: 'rasterising', percent: 4, note: 'Opening the files' });

  let seen = 0;
  const total = questionFiles.length + answerFiles.length;
  const tick = () => {
    seen++;
    report({
      stage: 'rasterising',
      percent: Math.min(18, 4 + (seen / Math.max(total, 1)) * 14),
      note: `Rendering page ${seen}`,
    });
  };

  const questionPages = await rasterise(questionFiles, tick);
  const answerPages = await rasterise(answerFiles, tick);

  // --- Questions ---
  const qGroups = batch(questionPages);
  const questions: Question[] = [];
  for (let i = 0; i < qGroups.length; i++) {
    report({
      stage: 'questions',
      percent: 20 + (i / qGroups.length) * 22,
      note:
        qGroups.length > 1
          ? `Reading the question paper (${i + 1} of ${qGroups.length})`
          : 'Reading the question paper',
    });
    await pace(report, 'questions', 20 + (i / qGroups.length) * 22, i);
    const offset = qGroups.slice(0, i).reduce((s, g) => s + g.length, 0);
    const { questions: got } = await post('/api/extract-questions', {
      images: asInput(qGroups[i]),
      pageOffset: offset,
      startIndex: questions.length,
    });
    questions.push(...(got as Question[]));
  }

  // --- Answers, mapped back onto those questions ---
  // One page of overlap keeps an answer that crosses a batch edge intact.
  const aGroups = batch(answerPages, 1);
  const answers: AnswerBlock[] = [];
  const taken: string[] = [];
  for (let i = 0; i < aGroups.length; i++) {
    report({
      stage: 'answers',
      percent: 44 + (i / aGroups.length) * 32,
      note:
        aGroups.length > 1
          ? `Finding answers on the sheet (${i + 1} of ${aGroups.length})`
          : 'Finding answers on the sheet',
    });
    await pace(report, 'answers', 44 + (i / aGroups.length) * 32, i);
    const offset = aGroups[i][0].page - 1;
    const { answers: got } = await post('/api/extract-answers', {
      images: asInput(aGroups[i]),
      questions,
      pageOffset: offset,
      startIndex: answers.length,
      takenQuestionIds: taken,
    });
    for (const a of got as AnswerBlock[]) {
      if (a.questionId) taken.push(a.questionId);
      answers.push(a);
    }
  }

  // --- Tighten every box against the page bitmap ---
  // The model says which answer is where; the pixels say exactly where it ends.
  report({ stage: 'answers', percent: 77, note: 'Pinning answers to the page' });
  const placed = await snapAnswers(answers, answerPages);

  // --- Marking ---
  await pace(report, 'grading', 80, 1);
  report({ stage: 'grading', percent: 80, note: 'Marking and writing feedback' });
  let grades: Result['grades'] = [];
  let overall: Result['overall'] = null;
  try {
    const g = await post('/api/grade', { questions, answers: placed });
    grades = g.grades ?? [];
    overall = g.overall ?? null;
  } catch {
    // Mapping is the product; marking is the bonus. A grading failure must not
    // throw away work the teacher can already use.
  }

  report({ stage: 'done', percent: 100, note: 'Ready' });
  return { questions, answers: placed, grades, overall, questionPages, answerPages };
}
