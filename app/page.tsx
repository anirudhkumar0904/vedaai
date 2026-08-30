'use client';

import Link from 'next/link';
import { ArrowRight, CalendarClock, ClipboardList, PieChart, Users } from 'lucide-react';
import AppShell from '@/components/AppShell';
import { Card, Empty, Page, ScorePill, Stat } from '@/components/ui';
import { activeProfileOf, dueLabel, formatDate, percent, useStore } from '@/lib/store';

export default function HomePage() {
  const db = useStore();
  const { classes, students, assignments, papers } = db;

  const open = assignments.filter((a) => a.status === 'assigned');
  const upcoming = [...open]
    .sort((a, b) => (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999'))
    .slice(0, 4);
  const recent = papers.slice(0, 4);
  const firstName = activeProfileOf(db).name.trim().split(/\s+/)[0] || 'there';

  return (
    <AppShell>
      <Page
        title={`Welcome back, ${firstName}`}
        subtitle="Everything you have marked and set, in one place."
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="Papers marked" value={papers.length} />
          <Stat label="Students" value={students.length} hint={`${classes.length} class${classes.length === 1 ? '' : 'es'}`} />
          <Stat label="Assignments open" value={open.length} tone={open.length ? 'text-warn' : 'text-ink'} />
          <Stat
            label="Average score"
            value={papers.length ? `${Math.round(papers.reduce((s, p) => s + percent(p.awarded, p.max), 0) / papers.length)}%` : '—'}
            tone="text-hit"
          />
        </div>

        <Link
          href="/exams"
          className="flex items-center gap-3 rounded-card border border-brand-ring bg-brand-soft px-4 py-3.5 transition hover:brightness-95"
        >
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-white text-brand">
            <ClipboardList size={17} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[13px] font-bold">Mark an answer sheet</span>
            <span className="block text-[12px] text-ink-3">
              Upload a question paper and a student&rsquo;s sheet to map and mark every answer.
            </span>
          </span>
          <ArrowRight size={16} className="shrink-0 text-brand" />
        </Link>

        <div className="grid gap-4 lg:grid-cols-2">
          <Card
            title="Recently marked"
            action={
              <Link href="/library" className="text-[11px] font-semibold text-ink-3 transition hover:text-ink-2">
                View all
              </Link>
            }
          >
            {recent.length === 0 ? (
              <Empty
                icon={<PieChart size={18} />}
                title="Nothing marked yet"
                body="Papers you mark are filed here automatically, so you can come back to the marks and feedback later."
              />
            ) : (
              <ul className="space-y-2">
                {recent.map((p) => (
                  <li key={p.id}>
                    <Link
                      href="/library"
                      className="flex items-center gap-2.5 rounded-panel border border-rule px-3 py-2.5 transition hover:bg-canvas"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[12.5px] font-semibold">
                          {p.studentName || p.title}
                        </span>
                        <span className="block text-[11px] text-ink-3">{formatDate(p.createdAt)}</span>
                      </span>
                      <ScorePill awarded={p.awarded} max={p.max} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card
            title="Coming up"
            action={
              <Link href="/assignments" className="text-[11px] font-semibold text-ink-3 transition hover:text-ink-2">
                View all
              </Link>
            }
          >
            {upcoming.length === 0 ? (
              <Empty
                icon={<CalendarClock size={18} />}
                title="No open assignments"
                body="Add one from the Assignments page to keep track of what each class owes you."
              />
            ) : (
              <ul className="space-y-2">
                {upcoming.map((a) => {
                  const due = dueLabel(a.dueDate);
                  const cls = classes.find((c) => c.id === a.classId);
                  return (
                    <li key={a.id}>
                      <Link
                        href="/assignments"
                        className="flex items-center gap-2.5 rounded-panel border border-rule px-3 py-2.5 transition hover:bg-canvas"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[12.5px] font-semibold">{a.title}</span>
                          <span className="block text-[11px] text-ink-3">
                            {cls ? `${cls.name} · ` : ''}
                            {a.subject || 'No subject'}
                          </span>
                        </span>
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${
                            due.overdue ? 'bg-miss-soft text-miss' : 'bg-canvas text-ink-3'
                          }`}
                        >
                          {due.text}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        </div>

        {classes.length === 0 && (
          <Card>
            <Empty
              icon={<Users size={18} />}
              title="Set up your classroom"
              body="Add a class and its students, and every assignment and marked paper can be filed against them."
              action={
                <Link
                  href="/classroom"
                  className="inline-flex items-center gap-1.5 rounded-full bg-ink px-3.5 py-2 text-[12.5px] font-semibold text-white transition hover:brightness-110"
                >
                  Go to My Classroom
                  <ArrowRight size={14} />
                </Link>
              }
            />
          </Card>
        )}
      </Page>
    </AppShell>
  );
}
