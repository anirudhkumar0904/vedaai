'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Check, ChevronDown, Plus, Settings, Trash2, X } from 'lucide-react';
import {
  activeProfileOf,
  addProfile,
  initialsOf,
  removeProfile,
  setActiveProfile,
  useStore,
} from '@/lib/store';

/**
 * The account switcher behind the top-bar chevron.
 *
 * The trigger keeps the exact markup it had as a static span — avatar chip,
 * name, chevron — so the bar looks unchanged until it is opened.
 */
export default function UserMenu() {
  const db = useStore();
  const active = activeProfileOf(db);

  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const root = useRef<HTMLDivElement>(null);
  const addInput = useRef<HTMLInputElement>(null);

  // Close on a click anywhere else, and on Escape.
  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  // Reset the inline form whenever the menu closes.
  useEffect(() => {
    if (!open) {
      setAdding(false);
      setName('');
    }
  }, [open]);

  useEffect(() => {
    if (adding) addInput.current?.focus();
  }, [adding]);

  const create = () => {
    if (!name.trim()) return;
    addProfile(name);
    setName('');
    setAdding(false);
    setOpen(false);
  };

  return (
    <div ref={root} className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Signed in as ${active.name}. Switch account`}
        className="flex items-center gap-2 pl-1 text-ink-3 transition hover:text-ink-2"
      >
        <span className="grid h-7 w-7 place-items-center rounded-full bg-canvas text-[11px] font-bold text-ink-2">
          {initialsOf(active.name)}
        </span>
        <span className="hidden text-[13px] font-medium text-ink sm:inline">{active.name}</span>
        <ChevronDown size={14} className={`transition ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div
          role="menu"
          className="rise absolute right-0 top-full z-50 mt-2 w-[248px] overflow-hidden rounded-card border border-rule bg-white shadow-card"
        >
          <p className="px-3 pt-3 text-[10px] font-bold uppercase tracking-wide text-ink-3">
            Switch account
          </p>

          <ul className="p-2">
            {db.profiles.map((p) => {
              const isActive = p.id === active.id;
              return (
                <li key={p.id} className="group relative">
                  <button
                    role="menuitem"
                    onClick={() => {
                      setActiveProfile(p.id);
                      setOpen(false);
                    }}
                    className={`flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left transition ${
                      isActive ? 'bg-canvas' : 'hover:bg-canvas'
                    }`}
                  >
                    <span
                      className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-[11px] font-bold ${
                        isActive ? 'bg-brand text-white' : 'bg-canvas text-ink-2'
                      }`}
                    >
                      {initialsOf(p.name)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[12.5px] font-semibold">{p.name}</span>
                      <span className="block truncate text-[11px] text-ink-3">{p.schoolName}</span>
                    </span>
                    {isActive && <Check size={14} className="shrink-0 text-brand" />}
                  </button>

                  {!isActive && db.profiles.length > 1 && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        removeProfile(p.id);
                      }}
                      aria-label={`Remove ${p.name}`}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-ink-3 opacity-0 transition hover:text-miss focus-visible:opacity-100 group-hover:opacity-100"
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </li>
              );
            })}
          </ul>

          <div className="border-t border-rule p-2">
            {adding ? (
              <div className="flex items-center gap-1.5">
                <input
                  ref={addInput}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') create();
                    if (e.key === 'Escape') {
                      e.stopPropagation();
                      setAdding(false);
                    }
                  }}
                  placeholder="Teacher name"
                  className="min-w-0 flex-1 rounded-lg border border-rule bg-white px-2 py-1.5 text-[12.5px] outline-none transition placeholder:text-ink-3 focus:border-brand"
                />
                <button
                  onClick={create}
                  disabled={!name.trim()}
                  aria-label="Add"
                  className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg transition ${
                    name.trim() ? 'bg-ink text-white hover:brightness-110' : 'bg-canvas text-ink-3'
                  }`}
                >
                  <Check size={14} />
                </button>
                <button
                  onClick={() => setAdding(false)}
                  aria-label="Cancel"
                  className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-ink-3 transition hover:bg-canvas"
                >
                  <X size={14} />
                </button>
              </div>
            ) : (
              <>
                <button
                  role="menuitem"
                  onClick={() => setAdding(true)}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-[12.5px] font-semibold text-ink-2 transition hover:bg-canvas"
                >
                  <Plus size={15} className="text-ink-3" />
                  Add teacher
                </button>
                <Link
                  role="menuitem"
                  href="/settings"
                  onClick={() => setOpen(false)}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-[12.5px] font-semibold text-ink-2 transition hover:bg-canvas"
                >
                  <Settings size={15} className="text-ink-3" />
                  Account settings
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
