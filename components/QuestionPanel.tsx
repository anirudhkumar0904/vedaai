'use client';

import { useEffect, useMemo, useState } from 'react';
import { ChevronDown, Sparkles } from 'lucide-react';
import type { AnswerBlock, Grade, Question } from '@/lib/types';

type Filter = 'all' | 'answered' | 'blank' | 'unmatched';

function scoreTone(g: Grade | undefined) {
  if (!g || g.status === 'unanswered') return 'bg-canvas text-ink-3';
  if (g.awarded >= g.max) return 'bg-hit-soft text-hit';
  if (g.awarded === 0) return 'bg-miss-soft text-miss';
  return 'bg-warn-soft text-warn';
}

/** "11 (a)" with parent "11" → badge "11", suffix "a." */
function splitNumber(q: Question) {
  if (!q.parent) return { badge: q.number.replace(/^Q\.?\s*/i, ''), suffix: null as string | null };
  const rest = q.number.slice(q.number.indexOf(q.parent) + q.parent.length);
  const suffix = rest.replace(/[()\s.]/g, '');
  return { badge: q.parent, suffix: suffix ? `${suffix}.` : null };
}

export default function QuestionPanel({
  questions,
  answers,
  grades,
  selectedQuestionId,
  selectedAnswerId,
  onSelectQuestion,
  onSelectAnswer,
}: {
  questions: Question[];
  answers: AnswerBlock[];
  grades: Grade[];
  selectedQuestionId: string | null;
  selectedAnswerId: string | null;
  onSelectQuestion: (id: string) => void;
  onSelectAnswer: (id: string) => void;
}) {
  const [filter, setFilter] = useState<Filter>('all');
  const [open, setOpen] = useState<Set<string>>(new Set());

  const answerFor = useMemo(
    () => new Map(answers.filter((a) => a.questionId).map((a) => [a.questionId!, a])),
    [answers]
  );
  const gradeFor = useMemo(() => new Map(grades.map((g) => [g.questionId, g])), [grades]);
  const strays = answers.filter((a) => !a.questionId);
  const blanks = questions.filter((q) => !answerFor.has(q.id));

  // Picking a highlight on the sheet opens the matching card.
  useEffect(() => {
    if (selectedQuestionId) setOpen((s) => new Set(s).add(selectedQuestionId));
  }, [selectedQuestionId]);

  const allOpen = questions.length > 0 && open.size >= questions.length;
  const toggleAll = () => setOpen(allOpen ? new Set() : new Set(questions.map((q) => q.id)));

  const visible =
    filter === 'answered'
      ? questions.filter((q) => answerFor.has(q.id))
      : filter === 'blank'
        ? blanks
        : filter === 'unmatched'
          ? []
          : questions;

  const chips: { key: Filter; label: string; count: number }[] = [
    { key: 'all', label: 'All', count: questions.length },
    { key: 'answered', label: 'Answered', count: questions.length - blanks.length },
    { key: 'blank', label: 'Unanswered', count: blanks.length },
    { key: 'unmatched', label: 'Unmatched', count: strays.length },
  ];

  return (
    <section className="flex min-h-0 flex-col rounded-card border border-rule bg-white">
      <header className="shrink-0 border-b border-rule px-4 py-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-[13px] font-bold">Extracted Questions (from question paper)</h2>
          <button
            onClick={toggleAll}
            className="shrink-0 rounded-full border border-rule px-3 py-1.5 text-[11px] font-semibold text-ink-2 transition hover:bg-canvas"
          >
            {allOpen ? 'Collapse All' : 'Expand All'}
          </button>
        </div>
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {chips.map((c) => (
            <button
              key={c.key}
              onClick={() => setFilter(c.key)}
              className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                filter === c.key ? 'bg-ink text-white' : 'bg-canvas text-ink-3 hover:text-ink-2'
              }`}
            >
              {c.label} {c.count}
            </button>
          ))}
        </div>
      </header>

      <div className="thin-scroll min-h-0 flex-1 space-y-2 overflow-y-auto p-3">
        {filter === 'unmatched' ? (
          strays.length === 0 ? (
            <p className="px-2 py-8 text-center text-[13px] text-ink-3">
              Everything the student wrote lines up with a question on the paper.
            </p>
          ) : (
            strays.map((a) => (
              <button
                key={a.id}
                onClick={() => onSelectAnswer(a.id)}
                className={`block w-full rounded-panel border px-3 py-3 text-left transition ${
                  selectedAnswerId === a.id
                    ? 'border-brand bg-brand-soft'
                    : 'border-rule hover:bg-canvas'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12px] font-bold text-brand">
                    {a.writtenLabel ?? 'Unlabelled'}
                  </span>
                  <span className="rounded-full bg-warn-soft px-2 py-0.5 text-[11px] font-bold text-warn">
                    No match
                  </span>
                </div>
                <p className="mt-1.5 line-clamp-2 text-[12.5px] leading-snug text-ink-2">{a.text}</p>
                <p className="mt-1.5 text-[11px] text-ink-3">
                  Page {a.regions[0]?.page ?? '?'} · {a.matchReason || 'no matching question'}
                </p>
              </button>
            ))
          )
        ) : (
          visible.map((q) => {
            const a = answerFor.get(q.id);
            const g = gradeFor.get(q.id);
            const selected = q.id === selectedQuestionId;
            const isOpen = open.has(q.id);
            const { badge, suffix } = splitNumber(q);
            const index = questions.findIndex((x) => x.id === q.id) + 1;

            return (
              <article
                key={q.id}
                className={`overflow-hidden rounded-panel border transition ${
                  selected ? 'border-brand' : 'border-rule'
                }`}
              >
                <button
                  onClick={() => {
                    onSelectQuestion(q.id);
                    setOpen((s) => {
                      const n = new Set(s);
                      if (n.has(q.id)) n.delete(q.id);
                      else n.add(q.id);
                      return n;
                    });
                  }}
                  className="flex w-full items-start gap-2.5 px-3 py-3 text-left transition hover:bg-canvas/60"
                >
                  <span
                    title={`Printed as ${q.number}`}
                    className={`grid h-[22px] w-[22px] shrink-0 place-items-center rounded-full text-[11px] font-bold text-white ${
                      selected ? 'bg-brand' : 'bg-ink'
                    }`}
                  >
                    {badge.length > 3 ? index : badge}
                  </span>
                  {suffix && (
                    <span className="shrink-0 pt-0.5 text-[12px] font-bold text-ink-2">{suffix}</span>
                  )}

                  <span className="min-w-0 flex-1">
                    <span className="block text-[12.5px] leading-[1.45] text-ink-2">{q.text}</span>
                    {!a && (
                      <span className="mt-1 inline-block text-[11px] font-semibold text-ink-3">
                        Not attempted
                      </span>
                    )}
                  </span>

                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${scoreTone(g)}`}>
                    {g ? `${g.awarded}/${g.max}` : `–/${q.marks ?? '–'}`}
                  </span>
                  <ChevronDown
                    size={15}
                    className={`mt-0.5 shrink-0 text-ink-3 transition ${isOpen ? 'rotate-180' : ''}`}
                  />
                </button>

                {isOpen && (
                  <div className="border-t border-rule bg-canvas/50 px-3 py-3">
                    <p className="flex items-center gap-1.5 text-[12px] font-bold">
                      <Sparkles size={12} className="text-brand" />
                      AI Feedback
                    </p>
                    <p className="mt-1 text-[12px] leading-[1.5] text-ink-2">
                      {g?.feedback ||
                        (a ? 'Not marked — review this one by hand.' : 'Not attempted.')}
                    </p>
                    {a && (
                      <p className="mt-2 text-[11px] text-ink-3">
                        Found on page{a.regions.length > 1 ? 's' : ''}{' '}
                        {a.regions.map((r) => r.page).join(', ')} · {a.matchReason || 'matched'} ·{' '}
                        {Math.round(a.confidence * 100)}% confidence
                      </p>
                    )}
                  </div>
                )}
              </article>
            );
          })
        )}
      </div>
    </section>
  );
}
