'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Bell,
  ChevronsRight,
  ClipboardList,
  FileText,
  HelpCircle,
  LayoutGrid,
  MonitorPlay,
  PanelLeft,
  PieChart,
  Settings,
  Sparkles,
} from 'lucide-react';
import { ArrowLeft } from 'lucide-react';
import UserMenu from './UserMenu';
import { activeProfileOf, crestOf, useStore } from '@/lib/store';

/**
 * The sidebar is the router now: each entry points at a real page. The markup
 * and classes are unchanged from the static version — only `button` became
 * `Link`, and `active` is read from the URL instead of hardcoded.
 */
const NAV = [
  { icon: LayoutGrid, label: 'Home', href: '/' },
  { icon: MonitorPlay, label: 'My Classroom', href: '/classroom' },
  { icon: FileText, label: 'Assignments', href: '/assignments' },
  { icon: ClipboardList, label: 'Exams', href: '/exams' },
  { icon: PieChart, label: 'My Library', href: '/library' },
];

/** Home matches exactly; the others match their subtrees. */
function isActive(pathname: string, href: string) {
  return href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);
}

/** What the top bar names, so the breadcrumb follows the page you are on. */
function sectionFor(pathname: string) {
  if (pathname.startsWith('/settings')) return { label: 'Settings', icon: Settings };
  // The fixture preview is a marking screen, so it reads as Exams.
  if (pathname.startsWith('/preview')) return { label: 'Exams', icon: ClipboardList };
  const hit = NAV.find((n) => n.href !== '/' && isActive(pathname, n.href));
  return hit ? { label: hit.label, icon: hit.icon } : { label: 'Home', icon: LayoutGrid };
}

function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2">
      <span className="grid h-7 w-7 place-items-center rounded-lg bg-ink text-[13px] font-extrabold text-white">
        V
      </span>
      {!compact && <span className="text-[17px] font-extrabold tracking-tight">VedaAI</span>}
    </div>
  );
}

function SchoolBadge({ compact = false }: { compact?: boolean }) {
  const profile = activeProfileOf(useStore());
  const crest = (
    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-hit-soft text-[10px] font-bold text-hit">
      {crestOf(profile.schoolName)}
    </span>
  );
  if (compact) return <div className="grid place-items-center py-2">{crest}</div>;
  return (
    <div className="flex items-center gap-2 rounded-panel bg-canvas px-2.5 py-2.5">
      {crest}
      <div className="min-w-0">
        <p className="truncate text-[12px] font-bold leading-tight">{profile.schoolName}</p>
        <p className="truncate text-[11px] text-ink-3">{profile.schoolLocation}</p>
      </div>
    </div>
  );
}

export function Sidebar({ collapsed }: { collapsed: boolean }) {
  const pathname = usePathname();

  if (collapsed) {
    return (
      <nav className="hidden w-[60px] shrink-0 flex-col items-center gap-1 rounded-card bg-white py-4 shadow-card md:flex">
        <Logo compact />
        <Link
          href="/exams"
          className="mt-4 grid h-9 w-9 place-items-center rounded-full border border-brand bg-ink text-brand transition hover:brightness-110"
        >
          <Sparkles size={16} />
        </Link>
        <ul className="mt-5 flex flex-col gap-1">
          {NAV.map(({ icon: Icon, label, href }) => {
            const active = isActive(pathname, href);
            return (
              <li key={label}>
                <Link
                  href={href}
                  title={label}
                  aria-current={active ? 'page' : undefined}
                  className={`grid h-9 w-9 place-items-center rounded-lg transition ${
                    active ? 'bg-canvas text-ink' : 'text-ink-3 hover:bg-canvas'
                  }`}
                >
                  <Icon size={17} />
                </Link>
              </li>
            );
          })}
        </ul>
        <div className="mt-auto flex flex-col items-center gap-2">
          <SchoolBadge compact />
          <Link
            href="/settings"
            title="Settings"
            className="grid h-8 w-8 place-items-center rounded-lg text-ink-3 hover:bg-canvas"
          >
            <ChevronsRight size={16} />
          </Link>
        </div>
      </nav>
    );
  }

  return (
    <nav className="hidden w-[218px] shrink-0 flex-col rounded-card bg-white p-3.5 shadow-card md:flex">
      <div className="flex items-center justify-between">
        <Logo />
        <PanelLeft size={16} className="text-ink-3" />
      </div>

      <Link
        href="/exams"
        className="mt-5 flex items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-brand bg-ink px-3 py-2.5 text-[12px] font-semibold text-white transition hover:brightness-110"
      >
        <Sparkles size={14} className="shrink-0 text-brand" />
        AI Teacher&rsquo;s Toolkit
      </Link>

      <ul className="mt-6 space-y-0.5">
        {NAV.map(({ icon: Icon, label, href }) => {
          const active = isActive(pathname, href);
          return (
            <li key={label}>
              <Link
                href={href}
                aria-current={active ? 'page' : undefined}
                className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] transition ${
                  active ? 'bg-canvas font-semibold text-ink' : 'text-ink-2 hover:bg-canvas'
                }`}
              >
                <Icon size={16} className={active ? 'text-ink' : 'text-ink-3'} />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>

      <div className="mt-auto space-y-3 pt-6">
        <Link
          href="/settings"
          aria-current={pathname.startsWith('/settings') ? 'page' : undefined}
          className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] transition ${
            pathname.startsWith('/settings')
              ? 'bg-canvas font-semibold text-ink'
              : 'text-ink-2 hover:bg-canvas'
          }`}
        >
          <Settings size={16} className="text-ink-3" />
          Settings
        </Link>
        <SchoolBadge />
      </div>
    </nav>
  );
}

export function TopBar({ onBack }: { onBack?: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const { label, icon: Icon } = sectionFor(pathname);

  // The workspace passes its own back behaviour; every other screen falls back
  // to history, then Home.
  const back = onBack ?? (() => (history.length > 1 ? router.back() : router.push('/')));

  return (
    <header className="flex items-center gap-3 border-b border-rule px-4 py-3">
      <button
        onClick={back}
        aria-label="Back"
        className="grid h-7 w-7 place-items-center rounded-lg text-ink-2 transition hover:bg-canvas"
      >
        <ArrowLeft size={17} />
      </button>
      <span className="flex items-center gap-1.5 text-[13px] font-medium text-ink-2">
        <Icon size={15} className="text-ink-3" />
        {label}
      </span>

      <div className="ml-auto flex items-center gap-3 text-ink-3">
        <HelpCircle size={17} />
        <span className="relative">
          <Bell size={17} />
          <span className="absolute -right-0.5 -top-0.5 h-1.5 w-1.5 rounded-full bg-brand" />
        </span>
        <Sparkles size={17} className="text-brand" />
        <UserMenu />
      </div>
    </header>
  );
}

export default function AppShell({
  collapsed = false,
  onBack,
  children,
}: {
  collapsed?: boolean;
  onBack?: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="flex h-screen gap-3 bg-canvas p-3">
      <Sidebar collapsed={collapsed} />
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden rounded-card bg-white shadow-card">
        <TopBar onBack={onBack} />
        {children}
      </div>
    </div>
  );
}
