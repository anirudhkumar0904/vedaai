import { NextResponse } from 'next/server';
import { callModel } from '@/lib/ai';
import type { AnswerBlock, Grade, Question } from '@/lib/types';

// Vercel caps this at 60s on Hobby and rejects the deployment outright if
// it is higher. On Pro (300s) it can safely go back up for long papers.
export const maxDuration = 60;
export const runtime = 'nodejs';

const SYSTEM = `You mark a student's exam script. You see the question and the transcribed answer only.

Return JSON: {"grades":[{"questionId","status","awarded","max","feedback"}],"overall":{"summary"}}

- One entry per question given, in the same order. Use the questionId verbatim.
- status: "correct" (fully right), "partial" (some credit), "incorrect" (attempted, no credit), "unanswered" (nothing was written for it).
- max: the marks printed for the question. When no marks are printed, use 1 for a one-line question, 2 for a short answer, 5 for an extended one, and say nothing about it in the feedback.
- awarded: 0 for unanswered and incorrect; between 0 and max otherwise. Give credit for correct method even when the final value is wrong.
- feedback: one or two sentences addressed to the teacher, naming the specific thing that was right or missing. For unanswered questions write "Not attempted." and nothing more. Never pad, never praise generically.
- A transcription marked [illegible] is not automatically wrong. Say that the writing could not be read and award nothing rather than guessing.
- overall.summary: two or three sentences on where this student is strong and what to reteach. Name topics, not marks.

Output JSON only.`;

export async function POST(req: Request) {
  try {
    const { questions, answers } = (await req.json()) as {
      questions: Question[];
      answers: AnswerBlock[];
    };
    const byQ = new Map(answers.filter((a) => a.questionId).map((a) => [a.questionId!, a]));

    const payload = questions
      .map((q) => {
        const a = byQ.get(q.id);
        return [
          `questionId: ${q.id}`,
          `number: ${q.number}`,
          `marks printed: ${q.marks ?? 'none'}`,
          `question: ${q.text}`,
          `answer: ${a?.text ? a.text : '(nothing written for this question)'}`,
        ].join('\n');
      })
      .join('\n\n---\n\n');

    const raw = await callModel(SYSTEM, payload, [], 0.2);

    const valid = new Map(questions.map((q) => [q.id, q]));
    const grades: Grade[] = (raw?.grades ?? [])
      .filter((g: any) => valid.has(g?.questionId))
      .map((g: any) => {
        const q = valid.get(g.questionId)!;
        const max = typeof g?.max === 'number' && g.max > 0 ? g.max : q.marks ?? 1;
        const answered = byQ.has(q.id);
        const status = answered
          ? (['correct', 'partial', 'incorrect'].includes(g?.status) ? g.status : 'partial')
          : 'unanswered';
        return {
          questionId: q.id,
          status,
          awarded: status === 'unanswered' ? 0 : Math.max(0, Math.min(max, Number(g?.awarded) || 0)),
          max,
          feedback: String(g?.feedback ?? '').trim() || (answered ? '' : 'Not attempted.'),
        } as Grade;
      });

    // Anything the model dropped still gets a row, so the list is never short.
    for (const q of questions) {
      if (grades.some((g) => g.questionId === q.id)) continue;
      const answered = byQ.has(q.id);
      grades.push({
        questionId: q.id,
        status: answered ? 'partial' : 'unanswered',
        awarded: 0,
        max: q.marks ?? 1,
        feedback: answered ? 'Not marked automatically — review this one.' : 'Not attempted.',
      });
    }
    grades.sort(
      (a, b) =>
        questions.findIndex((q) => q.id === a.questionId) -
        questions.findIndex((q) => q.id === b.questionId)
    );

    const awarded = grades.reduce((s, g) => s + g.awarded, 0);
    const max = grades.reduce((s, g) => s + g.max, 0);
    const unanswered = grades.filter((g) => g.status === 'unanswered').length;

    return NextResponse.json({
      grades,
      overall: {
        awarded,
        max,
        answered: grades.length - unanswered,
        unanswered,
        summary: String(raw?.overall?.summary ?? '').trim(),
      },
    });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message ?? 'Grading failed.' }, { status: 500 });
  }
}
