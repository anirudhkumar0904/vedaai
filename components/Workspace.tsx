'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import AppShell from './AppShell';
import QuestionPanel from './QuestionPanel';
import SheetViewer from './SheetViewer';
import { savePaper } from '@/lib/store';
import type { Result } from '@/lib/types';

export default function Workspace({
  result,
  onReset,
  autoSave = true,
}: {
  result: Result;
  onReset: () => void;
  /** Off for the fixture preview, which has no real paper behind it. */
  autoSave?: boolean;
}) {
  const { questions, answers, grades, overall, answerPages } = result;
  const [questionId, setQuestionId] = useState<string | null>(null);
  const [answerId, setAnswerId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [zoom, setZoom] = useState(1);
  const [tab, setTab] = useState<'questions' | 'sheet'>('questions');
  const [summaryOpen, setSummaryOpen] = useState(false);

  const answerByQuestion = useMemo(
    () => new Map(answers.filter((a) => a.questionId).map((a) => [a.questionId!, a])),
    [answers]
  );

  const selectQuestion = (id: string) => {
    setQuestionId(id);
    const a = answerByQuestion.get(id) ?? null;
    setAnswerId(a?.id ?? null);
    if (a?.regions[0]) {
      setPage(a.regions[0].page);
      setTab('sheet');
    }
  };

  const selectAnswer = (id: string) => {
    const a = answers.find((x) => x.id === id) ?? null;
    setAnswerId(id);
    setQuestionId(a?.questionId ?? null);
    if (a?.regions[0]) setPage(a.regions[0].page);
    setTab('sheet');
  };

  const unmatched = answers.filter((a) => !a.questionId).length;

  // A finished paper is filed to My Library on its own, so the marking screen
  // stays exactly as it was. Page bitmaps are not stored — see lib/store.ts.
  const filed = useRef(false);
  useEffect(() => {
    if (!autoSave || filed.current || questions.length === 0) return;
    filed.current = true;

    const gradeFor = new Map(grades.map((g) => [g.questionId, g]));
    const rows = questions.map((q) => {
      const g = gradeFor.get(q.id);
      return {
        number: q.number,
        text: q.text,
        awarded: g?.awarded ?? 0,
        max: g?.max ?? q.marks ?? 0,
        status: g?.status ?? (answerByQuestion.has(q.id) ? 'partial' : 'unanswered'),
        feedback: g?.feedback ?? '',
      };
    });

    savePaper({
      title: `Answer sheet — ${new Date().toLocaleString(undefined, {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      })}`,
      studentName: '',
      classId: null,
      awarded: overall?.awarded ?? rows.reduce((s, r) => s + r.awarded, 0),
      max: overall?.max ?? rows.reduce((s, r) => s + r.max, 0),
      answered: overall?.answered ?? rows.filter((r) => r.status !== 'unanswered').length,
      unanswered: overall?.unanswered ?? rows.filter((r) => r.status === 'unanswered').length,
      summary: overall?.summary ?? '',
      questions: rows,
    });
  }, [autoSave, questions, grades, overall, answerByQuestion]);

  return (
    <AppShell collapsed onBack={onReset}>
      <div className="thin-scroll flex shrink-0 items-center gap-2 overflow-x-auto border-b border-rule px-4 py-2.5">
        {overall && (
          <>
            <Stat label="Score" value={`${overall.awarded}/${overall.max}`} tone="text-ink" />
            <Stat label="Answered" value={String(overall.answered)} tone="text-hit" />
            <Stat label="Unanswered" value={String(overall.unanswered)} tone="text-ink-3" />
          </>
        )}
        <Stat label="Unmatched" value={String(unmatched)} tone="text-warn" />
        <button
          onClick={onReset}
          className="ml-auto shrink-0 rounded-full border border-rule px-3 py-1.5 text-[12px] font-semibold text-ink-2 transition hover:bg-canvas"
        >
          New paper
        </button>
      </div>

      {overall?.summary && (
        <button
          onClick={() => setSummaryOpen((v) => !v)}
          className="shrink-0 border-b border-rule bg-brand-soft/60 px-4 py-2.5 text-left text-[12.5px] leading-[1.5] text-ink-2"
        >
          <span className={summaryOpen ? '' : 'line-clamp-1'}>{overall.summary}</span>
        </button>
      )}

      {/* Below lg the two panels can't share the width, so they become tabs. */}
      <div className="flex shrink-0 gap-1 rounded-full bg-canvas p-1 lg:hidden" style={{ margin: '10px 16px 0' }}>
        {(['questions', 'sheet'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`flex-1 rounded-full py-1.5 text-[12px] font-semibold transition ${
              tab === t ? 'bg-ink text-white' : 'text-ink-3'
            }`}
          >
            {t === 'questions' ? 'Questions' : 'Answer Sheet'}
          </button>
        ))}
      </div>

      <div className="grid min-h-0 flex-1 gap-3 p-3 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <div className={`${tab === 'questions' ? 'flex' : 'hidden'} min-h-0 flex-col lg:flex`}>
          <QuestionPanel
            questions={questions}
            answers={answers}
            grades={grades}
            selectedQuestionId={questionId}
            selectedAnswerId={answerId}
            onSelectQuestion={selectQuestion}
            onSelectAnswer={selectAnswer}
          />
        </div>

        <div className={`${tab === 'sheet' ? 'flex' : 'hidden'} min-h-0 flex-col lg:flex`}>
          <SheetViewer
            pages={answerPages}
            answers={answers}
            questions={questions}
            selectedAnswerId={answerId}
            onSelectAnswer={selectAnswer}
            page={page}
            setPage={setPage}
            zoom={zoom}
            setZoom={setZoom}
          />
        </div>
      </div>
    </AppShell>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone: string }) {
  return (
    <span className="flex shrink-0 items-baseline gap-1.5 rounded-full bg-canvas px-2.5 py-1">
      <span className={`text-[12px] font-bold tabular-nums ${tone}`}>{value}</span>
      <span className="text-[11px] text-ink-3">{label}</span>
    </span>
  );
}
