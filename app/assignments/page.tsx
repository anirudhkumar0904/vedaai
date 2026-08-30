'use client';

import { useState } from 'react';
import { Check, FileText, Plus, RotateCcw, Trash2 } from 'lucide-react';
import AppShell from '@/components/AppShell';
import { Button, Card, Empty, Field, Input, Page, Select, Textarea } from '@/components/ui';
import {
  addAssignment,
  dueLabel,
  removeAssignment,
  setAssignmentStatus,
  useStore,
} from '@/lib/store';

type Filter = 'all' | 'open' | 'overdue' | 'done';

export default function AssignmentsPage() {
  const { assignments, classes } = useStore();
  const [filter, setFilter] = useState<Filter>('all');

  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('');
  const [classId, setClassId] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [notes, setNotes] = useState('');

  const create = () => {
    if (!title.trim()) return;
    addAssignment({ title, subject, classId: classId || null, dueDate: dueDate || null, notes });
    setTitle('');
    setSubject('');
    setDueDate('');
    setNotes('');
  };

  const open = assignments.filter((a) => a.status === 'assigned');
  const overdue = open.filter((a) => dueLabel(a.dueDate).overdue);
  const done = assignments.filter((a) => a.status === 'done');

  const visible =
    filter === 'open' ? open : filter === 'overdue' ? overdue : filter === 'done' ? done : assignments;

  const chips: { key: Filter; label: string; count: number }[] = [
    { key: 'all', label: 'All', count: assignments.length },
    { key: 'open', label: 'Open', count: open.length },
    { key: 'overdue', label: 'Overdue', count: overdue.length },
    { key: 'done', label: 'Done', count: done.length },
  ];

  return (
    <AppShell>
      <Page title="Assignments" subtitle="What each class owes you, and when.">
        <Card title="New assignment">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Title">
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Chapter 6 — Life Processes"
              />
            </Field>
            <Field label="Subject">
              <Input
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Science"
              />
            </Field>
            <Field label="Class">
              <Select value={classId} onChange={(e) => setClassId(e.target.value)}>
                <option value="">No class</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Due date">
              <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
            </Field>
            <Field label="Notes" className="sm:col-span-2">
              <Textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Anything the class needs to know."
              />
            </Field>
          </div>
          <div className="mt-3 flex justify-end">
            <Button onClick={create} disabled={!title.trim()}>
              <Plus size={14} />
              Add assignment
            </Button>
          </div>
        </Card>

        <Card
          title="All assignments"
          action={
            <div className="flex flex-wrap gap-1.5">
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
          }
        >
          {visible.length === 0 ? (
            <Empty
              icon={<FileText size={18} />}
              title={filter === 'all' ? 'No assignments yet' : 'Nothing here'}
              body={
                filter === 'all'
                  ? 'Add one above to start tracking what each class has been set.'
                  : 'Try another filter — there is nothing in this one right now.'
              }
            />
          ) : (
            <ul className="space-y-2">
              {visible.map((a) => {
                const due = dueLabel(a.dueDate);
                const cls = classes.find((c) => c.id === a.classId);
                const isDone = a.status === 'done';
                return (
                  <li
                    key={a.id}
                    className={`rounded-panel border px-3 py-3 transition ${
                      isDone ? 'border-rule bg-canvas/40' : 'border-rule'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <span className="min-w-0 flex-1">
                        <span
                          className={`block text-[12.5px] font-semibold ${
                            isDone ? 'text-ink-3 line-through' : ''
                          }`}
                        >
                          {a.title}
                        </span>
                        <span className="mt-0.5 block text-[11px] text-ink-3">
                          {cls ? `${cls.name} · ` : ''}
                          {a.subject || 'No subject'}
                        </span>
                        {a.notes && (
                          <span className="mt-1.5 block text-[12px] leading-[1.5] text-ink-2">
                            {a.notes}
                          </span>
                        )}
                      </span>

                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${
                          isDone
                            ? 'bg-hit-soft text-hit'
                            : due.overdue
                              ? 'bg-miss-soft text-miss'
                              : 'bg-canvas text-ink-3'
                        }`}
                      >
                        {isDone ? 'Done' : due.text}
                      </span>

                      <button
                        onClick={() => setAssignmentStatus(a.id, isDone ? 'assigned' : 'done')}
                        aria-label={isDone ? 'Mark as open' : 'Mark as done'}
                        title={isDone ? 'Mark as open' : 'Mark as done'}
                        className="shrink-0 text-ink-3 transition hover:text-hit"
                      >
                        {isDone ? <RotateCcw size={14} /> : <Check size={15} />}
                      </button>
                      <button
                        onClick={() => removeAssignment(a.id)}
                        aria-label={`Delete ${a.title}`}
                        className="shrink-0 text-ink-3 transition hover:text-miss"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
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
