'use client';

import type { ReactNode } from 'react';

/**
 * The small set of primitives the section pages share, so they match the
 * marking screens without each page reinventing the card, the empty state and
 * the form field.
 */

export function Page({
  title,
  subtitle,
  action,
  children,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="thin-scroll min-h-0 flex-1 overflow-y-auto">
      <div className="rise mx-auto w-full max-w-[980px] px-5 py-6 sm:px-6">
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-[22px] font-extrabold tracking-tight">{title}</h1>
            {subtitle && <p className="mt-1 text-[13px] text-ink-3">{subtitle}</p>}
          </div>
          {action}
        </header>
        <div className="mt-6 space-y-4">{children}</div>
      </div>
    </div>
  );
}

export function Card({
  title,
  action,
  children,
  className = '',
}: {
  title?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`rounded-card border border-rule bg-white ${className}`}>
      {(title || action) && (
        <header className="flex items-center justify-between gap-3 border-b border-rule px-4 py-3">
          {title && <h2 className="text-[13px] font-bold">{title}</h2>}
          {action}
        </header>
      )}
      <div className="p-4">{children}</div>
    </section>
  );
}

export function Stat({
  label,
  value,
  hint,
  tone = 'text-ink',
}: {
  label: string;
  value: string | number;
  hint?: string;
  tone?: string;
}) {
  return (
    <div className="rounded-card border border-rule bg-white px-4 py-3.5">
      <p className={`text-[24px] font-extrabold leading-none tabular-nums ${tone}`}>{value}</p>
      <p className="mt-1.5 text-[12px] font-semibold text-ink-2">{label}</p>
      {hint && <p className="mt-0.5 text-[11px] text-ink-3">{hint}</p>}
    </div>
  );
}

export function Empty({
  icon,
  title,
  body,
  action,
}: {
  icon?: ReactNode;
  title: string;
  body: string;
  action?: ReactNode;
}) {
  return (
    <div className="grid place-items-center px-4 py-10 text-center">
      {icon && <div className="mb-3 grid h-11 w-11 place-items-center rounded-full bg-canvas text-ink-3">{icon}</div>}
      <p className="text-[13px] font-bold">{title}</p>
      <p className="mt-1 max-w-[380px] text-[12.5px] leading-[1.5] text-ink-3">{body}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Button({
  children,
  onClick,
  type = 'button',
  variant = 'primary',
  disabled,
  className = '',
  title,
}: {
  children: ReactNode;
  onClick?: () => void;
  type?: 'button' | 'submit';
  variant?: 'primary' | 'ghost' | 'danger';
  disabled?: boolean;
  className?: string;
  title?: string;
}) {
  const styles =
    variant === 'primary'
      ? disabled
        ? 'cursor-not-allowed bg-[#D4D4D8] text-white'
        : 'bg-ink text-white hover:brightness-110'
      : variant === 'danger'
        ? 'border border-miss/40 bg-miss-soft text-miss hover:brightness-95'
        : 'border border-rule text-ink-2 hover:bg-canvas';
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      title={title}
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-[12.5px] font-semibold transition ${styles} ${className}`}
    >
      {children}
    </button>
  );
}

export function Field({
  label,
  children,
  className = '',
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1 block text-[11px] font-semibold text-ink-2">{label}</span>
      {children}
    </label>
  );
}

const control =
  'w-full rounded-panel border border-rule bg-white px-3 py-2 text-[13px] text-ink outline-none transition placeholder:text-ink-3 focus:border-brand';

export function Input(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`${control} ${props.className ?? ''}`} />;
}

export function Select(props: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={`${control} ${props.className ?? ''}`} />;
}

export function Textarea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={`${control} resize-y ${props.className ?? ''}`} />;
}

export function Pill({
  children,
  tone = 'bg-canvas text-ink-3',
}: {
  children: ReactNode;
  tone?: string;
}) {
  return (
    <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${tone}`}>
      {children}
    </span>
  );
}

/** Marks-out-of pill, coloured the same way the marking screen colours scores. */
export function ScorePill({ awarded, max }: { awarded: number; max: number }) {
  const tone =
    max === 0
      ? 'bg-canvas text-ink-3'
      : awarded >= max
        ? 'bg-hit-soft text-hit'
        : awarded === 0
          ? 'bg-miss-soft text-miss'
          : 'bg-warn-soft text-warn';
  return <Pill tone={tone}>{`${awarded}/${max}`}</Pill>;
}
