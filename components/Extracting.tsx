'use client';

import AppShell from './AppShell';
import type { Progress } from '@/lib/pipeline';

function Sparkle({ className, size }: { className: string; size: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={className} aria-hidden>
      <path
        d="M12 0c.6 6.2 5.2 10.8 11.4 11.4v1.2C17.2 13.2 12.6 17.8 12 24c-.6-6.2-5.2-10.8-11.4-11.4v-1.2C6.8 10.8 11.4 6.2 12 0z"
        fill="currentColor"
      />
    </svg>
  );
}

export default function Extracting({ progress }: { progress: Progress | null }) {
  return (
    <AppShell collapsed>
      <div className="grid flex-1 place-items-center px-6 py-16">
        <div className="rise text-center">
          <div className="twinkle relative mx-auto mb-6 h-[72px] w-[86px] text-brand">
            <Sparkle className="absolute left-[26px] top-0" size={38} />
            <Sparkle className="absolute left-0 top-[30px]" size={22} />
            <Sparkle className="absolute left-[24px] top-[44px]" size={17} />
          </div>

          <h2 className="text-[22px] font-extrabold tracking-tight">Extracting...</h2>
          <p className="mt-1.5 text-[13px] text-ink-3">
            {progress?.note ?? 'This may take a while'}
          </p>

          <div className="mx-auto mt-6 h-1 w-[220px] overflow-hidden rounded-full bg-canvas">
            <div
              className="h-full rounded-full bg-brand transition-[width] duration-700 ease-out"
              style={{ width: `${progress?.percent ?? 4}%` }}
            />
          </div>
        </div>
      </div>
    </AppShell>
  );
}
