'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ChevronDown, PieChart, Sparkles, Trash2 } from 'lucide-react';
import AppShell from '@/components/AppShell';
import { Card, Empty, Input, Page, ScorePill, Stat } from '@/components/ui';
import { formatDate, percent, removePaper, useStore } from '@/lib/store';

export default function LibraryPage() {
  const { papers, classes } = useStore();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<Set<string>>(new Set());

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return papers;
    return papers.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.studentName.toLowerCase().includes(q) ||
        p.summary.toLowerCase().includes(q)
    );
  }, [papers, query]);

  const toggle = (id: string) =>
    setOpen((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  const average = papers.length
    ? Math.round(papers.reduce((s, p) => s + percent(p.awarded, p.max), 0) / papers.length)
    : 0;

  return (
    <AppShell>
      <Page
        title="My Library"
        subtitle="Every paper you have marked, filed automatically when the marking finishes."
      >
        <div className="grid gap-3 sm:grid-cols-3">
          <Stat label="Papers" value={papers.length} />
          <Stat label="Average score" value={papers.length ? `${average}%` : '—'} tone="text-hit" />
          <Stat
            label="Questions marked"
            value={papers.reduce((s, p) => s + p.questions.length, 0)}
          />
        </div>

        <Card
          title="Marked papers"
          action={
            papers.length > 0 ? (
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search"
                className="h-8 w-[180px] py-1 text-[12px]"
              />
            ) : null
          }
        >
          {papers.length === 0 ? (
            <Empty
              icon={<PieChart size={18} />}
              title="Nothing filed yet"
              body="Mark an answer sheet and it lands here on its own — marks, feedback and the overall summary."
              action={
                <Link
                  href="/exams"
                  className="inline-flex items-center gap-1.5 rounded-full bg-ink px-3.5 py-2 text-[12.5px] font-semibold text-white transition hover:brightness-110"
                >
                  Mark an answer sheet
                </Link>
              }
            />
          ) : visible.length === 0 ? (
            <Empty title="No matches" body="Nothing in the library matches that search." />
          ) : (
            <ul className="space-y-2">
              {visible.map((p) => {
                const isOpen = open.has(p.id);
                const cls = classes.find((c) => c.id === p.classId);
                return (
                  <li key={p.id} className="overflow-hidden rounded-panel border border-rule">
                    <div className="flex items-start gap-2.5 px-3 py-3">
                      <button
                        onClick={() => toggle(p.id)}
                        className="flex min-w-0 flex-1 items-start gap-2.5 text-left"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[12.5px] font-semibold">
                            {p.studentName || p.title}
                          </span>
                          <span className="mt-0.5 block text-[11px] text-ink-3">
                            {formatDate(p.createdAt)}
                            {cls ? ` · ${cls.name}` : ''} · {p.questions.length} question
                            {p.questions.length === 1 ? '' : 's'} · {p.unanswered} unanswered
                          </span>
                        </span>
                        <span className="shrink-0 self-center text-[11px] font-bold tabular-nums text-ink-3">
                          {percent(p.awarded, p.max)}%
                        </span>
                        <ScorePill awarded={p.awarded} max={p.max} />
                        <ChevronDown
                          size={15}
                          className={`mt-0.5 shrink-0 text-ink-3 transition ${isOpen ? 'rotate-180' : ''}`}
                        />
                      </button>
                      <button
                        onClick={() => removePaper(p.id)}
                        aria-label={`Delete ${p.studentName || p.title}`}
                        className="mt-0.5 shrink-0 text-ink-3 transition hover:text-miss"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>

                    {isOpen && (
                      <div className="border-t border-rule bg-canvas/50 px-3 py-3">
                        {p.summary && (
                          <p className="mb-3 flex items-start gap-1.5 rounded-panel bg-brand-soft/60 px-2.5 py-2 text-[12px] leading-[1.5] text-ink-2">
                            <Sparkles size={12} className="mt-[3px] shrink-0 text-brand" />
                            <span>{p.summary}</span>
                          </p>
                        )}
                        <ul className="space-y-1.5">
                          {p.questions.map((q, i) => (
                            <li key={i} className="flex items-start gap-2.5">
                              <span className="mt-[1px] grid h-[20px] w-[22px] shrink-0 place-items-center rounded-full bg-ink text-[10px] font-bold text-white">
                                {q.number.replace(/^Q\.?\s*/i, '').slice(0, 4)}
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="block text-[12px] leading-[1.45] text-ink-2">
                                  {q.text}
                                </span>
                                {q.feedback && (
                                  <span className="mt-0.5 block text-[11px] leading-[1.45] text-ink-3">
                                    {q.feedback}
                                  </span>
                                )}
                              </span>
                              <ScorePill awarded={q.awarded} max={q.max} />
                            </li>
                          ))}
                        </ul>
                        <p className="mt-3 text-[11px] text-ink-3">
                          Marks and feedback are kept; the scanned pages are not stored, so the
                          highlighted sheet is only available during the marking session.
                        </p>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </Page>
    </AppShell>
  );
}
