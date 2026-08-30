import { NextResponse } from 'next/server';
import { callModel, type ImageInput } from '@/lib/ai';
import type { Question } from '@/lib/types';

// Vercel caps this at 60s on Hobby and rejects the deployment outright if
// it is higher. On Pro (300s) it can safely go back up for long papers.
export const maxDuration = 60;
export const runtime = 'nodejs';

const SYSTEM = `You transcribe printed examination papers into a structured list of questions.

Return JSON: {"questions":[{"number","parent","section","text","marks","page"}]}

Rules, in priority order:

1. ORDER. Emit questions in the exact order they are printed — top to bottom, page by page. For two-column layouts, finish the left column of a page before the right column.

2. SUB-PARTS ARE SEPARATE ENTRIES. If question 11 has parts (a) and (b), emit two entries: "11 (a)" and "11 (b)". Never merge them. The same applies to (i)/(ii)/(iii) and to a/b/c under a numbered stem. If a part has its own sub-parts, emit the deepest labelled level only, with "number" showing the full path, e.g. "11 (b) (ii)".

3. NUMBERING IS VERBATIM. Copy the label exactly as printed, including brackets, dots and roman numerals. Do not renumber, normalise or fix gaps. If the paper skips from 7 to 9, so do you.

4. PARENT AND STEM. For a sub-part, set "parent" to the parent label ("11") and prefix "text" with the parent's shared stem when the part cannot be understood without it, written as "<stem> — <part text>". For a top-level question set "parent" to null. Never emit a standalone entry for a stem that only introduces sub-parts.

5. TEXT. Transcribe the full question wording. Keep mathematical notation as written. Describe any diagram or table the question depends on in square brackets, e.g. "[diagram: right-angled triangle, base 6 cm]".

6. MARKS. If marks are printed for the entry (e.g. "[3]", "(2 marks)"), put the number in "marks", else null. Marks printed against a parent only, with no per-part split, go on each part as null.

7. SECTION. Carry the current section or unit heading ("Section A", "Part II") into "section", else null.

8. PAGE. 1-based page number where the entry starts, using the PAGE markers given.

9. EXCLUDE. Rubrics, general instructions, headers, footers, invigilator notes, blank ruled space and answer keys are not questions. Choice markers like "OR" are not questions, but both alternatives that follow are — emit them with their printed labels.

Transcribe what is on the page. Never invent a question that is not printed. Output JSON only.`;

export async function POST(req: Request) {
  try {
    const { images, pageOffset = 0, startIndex = 0 } = (await req.json()) as {
      images: ImageInput[];
      pageOffset?: number;
      startIndex?: number;
    };
    if (!images?.length) return NextResponse.json({ error: 'No pages received.' }, { status: 400 });

    const raw = await callModel(
      SYSTEM,
      `The pages below are pages ${pageOffset + 1}-${pageOffset + images.length} of the question paper. ` +
        `The PAGE markers are local; report "page" as the local number.`,
      images
    );

    const questions: Question[] = (raw?.questions ?? []).map((q: any, i: number) => ({
      id: `q${startIndex + i + 1}`,
      number: String(q?.number ?? `${i + 1}`).trim(),
      parent: q?.parent ? String(q.parent).trim() : null,
      section: q?.section ? String(q.section).trim() : null,
      text: String(q?.text ?? '').trim(),
      marks: typeof q?.marks === 'number' ? q.marks : null,
      page: pageOffset + Math.max(1, Math.min(images.length, Number(q?.page) || 1)),
    }));

    if (!questions.length)
      return NextResponse.json(
        { error: 'No questions were found on those pages. Check that the question paper uploaded correctly.' },
        { status: 422 }
      );

    return NextResponse.json({ questions });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message ?? 'Question extraction failed.' }, { status: 500 });
  }
}
