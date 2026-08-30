'use client';

import { useEffect, useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { AnswerBlock, PageImage, Question } from '@/lib/types';

export default function SheetViewer({
  pages,
  answers,
  questions,
  selectedAnswerId,
  onSelectAnswer,
  page,
  setPage,
  zoom,
  setZoom,
}: {
  pages: PageImage[];
  answers: AnswerBlock[];
  questions: Question[];
  selectedAnswerId: string | null;
  onSelectAnswer: (id: string) => void;
  page: number;
  setPage: (p: number) => void;
  zoom: number;
  setZoom: (z: number) => void;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const active = useRef<HTMLButtonElement | null>(null);

  const tagFor = (a: AnswerBlock) => {
    const q = questions.find((x) => x.id === a.questionId);
    if (q) return q.number.replace(/\s+/g, '').startsWith('Q') ? q.number : `Q${q.number}`;
    return a.writtenLabel ?? 'No match';
  };

  useEffect(() => {
    if (selectedAnswerId && active.current)
      active.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [selectedAnswerId, page]);

  const current = pages.find((p) => p.page === page) ?? pages[0];
  const selected = answers.find((a) => a.id === selectedAnswerId) ?? null;
  const continuation =
    selected && selected.regions.length > 1
      ? selected.regions.map((r) => r.page).filter((p) => p !== page)
      : [];

  const marks = answers.flatMap((a) =>
    a.regions
      .map((r, i) => ({ a, r, i }))
      .filter(({ r }) => r.page === current.page)
  );

  return (
    <section className="flex min-h-0 flex-col rounded-card border border-rule bg-white">
      <header className="flex shrink-0 items-center justify-between gap-3 border-b border-rule px-4 py-3">
        <h2 className="text-[13px] font-bold">Answer Sheet</h2>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 rounded-full border border-rule px-1 py-0.5">
            <button
              onClick={() => setZoom(Math.max(0.6, +(zoom - 0.2).toFixed(1)))}
              aria-label="Zoom out"
              className="grid h-6 w-6 place-items-center rounded-full text-ink-2 transition hover:bg-canvas"
            >
              −
            </button>
            <span className="w-11 text-center text-[11px] font-semibold tabular-nums">
              {Math.round(zoom * 100)}%
            </span>
            <button
              onClick={() => setZoom(Math.min(2.5, +(zoom + 0.2).toFixed(1)))}
              aria-label="Zoom in"
              className="grid h-6 w-6 place-items-center rounded-full text-ink-2 transition hover:bg-canvas"
            >
              +
            </button>
          </div>

          <div className="flex items-center gap-1 rounded-full border border-rule px-1 py-0.5">
            <button
              onClick={() => setPage(Math.max(1, page - 1))}
              disabled={page <= 1}
              aria-label="Previous page"
              className="grid h-6 w-6 place-items-center rounded-full text-ink-2 transition hover:bg-canvas disabled:opacity-30"
            >
              <ChevronLeft size={14} />
            </button>
            <span className="px-1 text-[11px] font-semibold">
              Page {page} of {pages.length}
            </span>
            <button
              onClick={() => setPage(Math.min(pages.length, page + 1))}
              disabled={page >= pages.length}
              aria-label="Next page"
              className="grid h-6 w-6 place-items-center rounded-full text-ink-2 transition hover:bg-canvas disabled:opacity-30"
            >
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </header>

      {continuation.length > 0 && (
        <button
          onClick={() => setPage(continuation[0])}
          className="shrink-0 border-b border-rule bg-hit-soft px-4 py-2 text-left text-[12px] font-semibold text-hit"
        >
          This answer continues on page {continuation.join(', ')} — jump there
        </button>
      )}

      <div ref={scroller} className="thin-scroll min-h-0 flex-1 overflow-auto bg-canvas/40 p-4">
        <figure
          className="relative mx-auto"
          style={{ width: `${zoom * 100}%` }}
        >
          <img
            src={current.dataUrl}
            alt={`Answer sheet page ${current.page}`}
            className="block w-full rounded-panel border border-rule bg-white"
            draggable={false}
          />

          {marks.map(({ a, r, i }) => {
            const isActive = a.id === selectedAnswerId;
            const unmatched = !a.questionId;
            return (
              <button
                key={`${a.id}-${i}`}
                ref={isActive ? active : undefined}
                onClick={() => onSelectAnswer(a.id)}
                style={{ left: `${r.x}%`, top: `${r.y}%`, width: `${r.w}%`, height: `${r.h}%` }}
                aria-label={`Answer to ${tagFor(a)}`}
                className={`group absolute rounded-md border-2 transition ${
                  isActive
                    ? unmatched
                      ? 'settle z-20 border-warn bg-warn/[0.14]'
                      : 'settle z-20 border-hit bg-hit/[0.12]'
                    : unmatched
                      ? 'z-10 border-transparent hover:border-warn/50'
                      : 'z-10 border-transparent hover:border-hit/50'
                }`}
              >
                <span
                  className={`pointer-events-none absolute -top-[19px] left-[-2px] rounded-t-md px-1.5 py-[2px] text-[10px] font-bold text-white transition ${
                    isActive ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                  } ${unmatched ? 'bg-warn' : 'bg-hit'}`}
                >
                  {tagFor(a)}
                  {a.regions.length > 1 ? ` ${i + 1}/${a.regions.length}` : ''}
                </span>
              </button>
            );
          })}
        </figure>
      </div>
    </section>
  );
}
