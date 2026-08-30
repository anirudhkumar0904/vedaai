import { NextResponse } from 'next/server';
import { BOX_FORMAT, callModel, toRegion, type ImageInput } from '@/lib/ai';
import type { AnswerBlock, Question, Region } from '@/lib/types';

// Vercel caps this at 60s on Hobby and rejects the deployment outright if
// it is higher. On Pro (300s) it can safely go back up for long papers.
export const maxDuration = 60;
export const runtime = 'nodejs';

const SYSTEM = `You read a scanned handwritten answer sheet and locate each answer on the page.

Return JSON: {"answers":[{"writtenLabel","questionId","text","confidence","matchReason","boxes":[{"page","box":[...]}]}]}

An "answer block" is one continuous piece of work the student wrote for one question. Split the sheet into blocks, then place each one.

MATCHING
- Match on the number the student wrote, first and above all. "11(b)", "11 b", "Q11(b)" and "11-b" all point at the question whose printed number is "11 (b)".
- The student may answer in any order. Never assume the nth block answers the nth question. Position on the page carries no weight.
- If no label was written, match on content: which question does this text actually answer? Set writtenLabel to null and say so in matchReason.
- If a block matches no question on the paper — a rough working page, a repeated attempt under a number that does not exist, notes, a crossed-out block — set questionId to null. Do not force it onto the nearest question.
- Only one block per question. If the student answered the same question twice, keep the one that is not struck through; if both stand, keep the later one and add the earlier one as a separate block with questionId null and matchReason "second attempt".
- Questions with no work anywhere on the sheet simply get no block. Never invent one.

BOXES
- ${BOX_FORMAT}
- The box must tightly enclose the written answer, including its number label and any diagram or working that belongs to it. Do not include the neighbouring answers, the margin ruling, or the whole page.
- If an answer continues onto the next page, emit one box per page, each holding only the part on that page, in page order. This is the only reason to return more than one box.
- "page" is 1-based and must match the PAGE markers given.

TEXT
- Transcribe the handwriting as faithfully as you can, keeping line breaks. Mark anything unreadable as [illegible]. Describe drawn work in square brackets, e.g. "[diagram: labelled cell membrane]". Note struck-through work as [crossed out].

confidence is 0-1 for the match, not the transcription. matchReason is one short clause, e.g. "labelled 11(b)". Output JSON only.`;

export async function POST(req: Request) {
  try {
    const {
      images,
      questions,
      pageOffset = 0,
      startIndex = 0,
      takenQuestionIds = [],
    } = (await req.json()) as {
      images: ImageInput[];
      questions: Question[];
      pageOffset?: number;
      startIndex?: number;
      takenQuestionIds?: string[];
    };
    if (!images?.length) return NextResponse.json({ error: 'No pages received.' }, { status: 400 });

    const manifest = questions
      .map((q) => `${q.id} | ${q.number} | ${q.text.slice(0, 200).replace(/\s+/g, ' ')}`)
      .join('\n');

    const raw = await callModel(
      SYSTEM,
      `Questions on the paper (questionId | printed number | wording):\n${manifest}\n\n` +
        `The pages below are pages ${pageOffset + 1}-${pageOffset + images.length} of the answer sheet. ` +
        `The PAGE markers are local — report "page" as the local number. ` +
        `Use the questionId values above verbatim.`,
      images
    );

    const valid = new Set(questions.map((q) => q.id));
    const claimed = new Set<string>(takenQuestionIds);

    const answers: AnswerBlock[] = (raw?.answers ?? []).map((a: any, i: number) => {
      let questionId: string | null =
        typeof a?.questionId === 'string' && valid.has(a.questionId) ? a.questionId : null;
      if (questionId && claimed.has(questionId)) questionId = null;
      if (questionId) claimed.add(questionId);

      const regions: Region[] = (a?.boxes ?? [])
        .map((b: any) => {
          const local = Math.max(1, Math.min(images.length, Number(b?.page) || 1));
          const dims = images[local - 1];
          return toRegion(pageOffset + local, b?.box, dims);
        })
        .filter(Boolean) as Region[];

      return {
        id: `a${startIndex + i + 1}`,
        writtenLabel: a?.writtenLabel ? String(a.writtenLabel).trim() : null,
        questionId,
        text: String(a?.text ?? '').trim(),
        regions,
        confidence: typeof a?.confidence === 'number' ? Math.max(0, Math.min(1, a.confidence)) : 0.5,
        matchReason: String(a?.matchReason ?? '').trim(),
      };
    });

    return NextResponse.json({ answers });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message ?? 'Answer extraction failed.' }, { status: 500 });
  }
}
