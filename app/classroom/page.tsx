'use client';

import { Users } from 'lucide-react';
import AppShell from '@/components/AppShell';
import { Card, Empty, Page } from '@/components/ui';
import { useStore } from '@/lib/store';

/** Each class, and the students in it. Nothing else. */
export default function ClassroomPage() {
  const { classes, students } = useStore();

  const unassigned = students.filter((s) => !s.classId);

  return (
    <AppShell>
      <Page title="My Classroom">
        {classes.length === 0 && students.length === 0 ? (
          <Card>
            <Empty
              icon={<Users size={18} />}
              title="No classes yet"
              body="Nothing has been set up for this account."
            />
          </Card>
        ) : (
          <>
            {classes.map((c) => {
              const roster = students.filter((s) => s.classId === c.id);
              return (
                <Card key={c.id} title={`${c.name}${c.subject ? ` · ${c.subject}` : ''}`}>
                  {roster.length === 0 ? (
                    <p className="px-1 py-2 text-[12.5px] text-ink-3">No students in this class.</p>
                  ) : (
                    <ul className="space-y-2">
                      {roster.map((s) => (
                        <li
                          key={s.id}
                          className="flex items-center gap-2.5 rounded-panel border border-rule px-3 py-2.5"
                        >
                          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-canvas text-[11px] font-bold text-ink-2">
                            {s.roll || s.name.slice(0, 2).toUpperCase()}
                          </span>
                          <span className="min-w-0 flex-1 truncate text-[12.5px] font-semibold">
                            {s.name}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </Card>
              );
            })}

            {/* Only appears if a student somehow sits outside every class. */}
            {unassigned.length > 0 && (
              <Card title="No class">
                <ul className="space-y-2">
                  {unassigned.map((s) => (
                    <li
                      key={s.id}
                      className="flex items-center gap-2.5 rounded-panel border border-rule px-3 py-2.5"
                    >
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-canvas text-[11px] font-bold text-ink-2">
                        {s.roll || s.name.slice(0, 2).toUpperCase()}
                      </span>
                      <span className="min-w-0 flex-1 truncate text-[12.5px] font-semibold">
                        {s.name}
                      </span>
                    </li>
                  ))}
                </ul>
              </Card>
            )}
          </>
        )}
      </Page>
    </AppShell>
  );
}
