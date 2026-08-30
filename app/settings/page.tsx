'use client';

import { useEffect, useState } from 'react';
import { Download, Trash2 } from 'lucide-react';
import AppShell from '@/components/AppShell';
import { Button, Card, Field, Input, Page, Pill } from '@/components/ui';
import { activeProfileOf, clearAll, exportJson, updateActiveProfile, useStore } from '@/lib/store';

type Limits = { provider: string; maxImagesPerRequest: number; maxImageEdge: number };

export default function SettingsPage() {
  const db = useStore();
  const { classes, students, assignments, papers, profiles } = db;
  // Settings edits whoever the top-bar dropdown currently has signed in.
  const profile = activeProfileOf(db);
  const [limits, setLimits] = useState<Limits | null>(null);
  const [confirming, setConfirming] = useState(false);

  // Only the server knows which provider is configured, so it is read rather
  // than set here — the key lives in .env.local.
  useEffect(() => {
    let live = true;
    fetch('/api/limits')
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => live && j && setLimits(j))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);

  return (
    <AppShell>
      <Page title="Settings" subtitle="Your details, the configured model, and your local data.">
        <Card title={`Profile — ${profile.name}`}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Your name">
              <Input
                value={profile.name}
                onChange={(e) => updateActiveProfile({ name: e.target.value })}
                placeholder="Madhur Rastogi"
              />
            </Field>
            <Field label="School">
              <Input
                value={profile.schoolName}
                onChange={(e) => updateActiveProfile({ schoolName: e.target.value })}
                placeholder="Delhi Public School"
              />
            </Field>
            <Field label="Location">
              <Input
                value={profile.schoolLocation}
                onChange={(e) => updateActiveProfile({ schoolLocation: e.target.value })}
                placeholder="Bokaro Steel City"
              />
            </Field>
          </div>
          <p className="mt-3 text-[11px] text-ink-3">
            Saved as you type, for the account signed in right now. Switch accounts from the name in
            the top bar — there {profiles.length === 1 ? 'is 1 teacher' : `are ${profiles.length} teachers`} on this device.
          </p>
        </Card>

        <Card title="AI provider">
          {limits ? (
            <dl className="grid gap-3 sm:grid-cols-3">
              <div>
                <dt className="text-[11px] font-semibold text-ink-2">Provider</dt>
                <dd className="mt-1">
                  <Pill tone="bg-hit-soft text-hit">{limits.provider}</Pill>
                </dd>
              </div>
              <div>
                <dt className="text-[11px] font-semibold text-ink-2">Pages per request</dt>
                <dd className="mt-1 text-[13px] font-bold tabular-nums">
                  {limits.maxImagesPerRequest}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] font-semibold text-ink-2">Page size sent</dt>
                <dd className="mt-1 text-[13px] font-bold tabular-nums">
                  {limits.maxImageEdge}px
                </dd>
              </div>
            </dl>
          ) : (
            <p className="text-[12.5px] text-ink-3">Reading the server configuration…</p>
          )}
          <p className="mt-3 text-[11px] leading-[1.5] text-ink-3">
            Read from the server, which is the only side that knows the configured key. To change
            provider, set <code className="rounded bg-canvas px-1">AI_PROVIDER</code> in{' '}
            <code className="rounded bg-canvas px-1">.env.local</code> and restart.
          </p>
        </Card>

        <Card title="Your data">
          <div className="flex flex-wrap gap-4 text-[12.5px] text-ink-2">
            <span>
              <b className="tabular-nums">{classes.length}</b> classes
            </span>
            <span>
              <b className="tabular-nums">{students.length}</b> students
            </span>
            <span>
              <b className="tabular-nums">{assignments.length}</b> assignments
            </span>
            <span>
              <b className="tabular-nums">{papers.length}</b> marked papers
            </span>
          </div>
          <p className="mt-3 text-[11px] leading-[1.5] text-ink-3">
            Everything is stored in this browser only — there is no server behind it, so clearing
            site data or opening the app elsewhere starts you from empty. Export a copy to keep it.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button variant="ghost" onClick={() => exportJson(db)}>
              <Download size={14} />
              Export as JSON
            </Button>
            {confirming ? (
              <>
                <Button
                  variant="danger"
                  onClick={() => {
                    clearAll();
                    setConfirming(false);
                  }}
                >
                  <Trash2 size={14} />
                  Yes, delete everything
                </Button>
                <Button variant="ghost" onClick={() => setConfirming(false)}>
                  Cancel
                </Button>
              </>
            ) : (
              <Button variant="danger" onClick={() => setConfirming(true)}>
                <Trash2 size={14} />
                Clear all data
              </Button>
            )}
          </div>
        </Card>
      </Page>
    </AppShell>
  );
}
