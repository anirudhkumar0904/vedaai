'use client';

import { useSyncExternalStore } from 'react';

/**
 * Local persistence for everything outside the marking flow.
 *
 * The app has no backend by design — the README is explicit that nothing
 * survives the session — so classes, students, assignments and marked papers
 * live in `localStorage` instead. That makes them genuinely a teacher's own
 * data rather than sample content, at the cost of being per-browser. Anything
 * that would need a server (sharing, multi-device, multi-teacher) is out of
 * reach and the UI says so rather than pretending otherwise.
 *
 * Page bitmaps are deliberately NOT stored. A four-page sheet is well over a
 * megabyte of base64 and would exhaust the quota after two or three papers, so
 * a saved paper keeps its marks and feedback and drops the images.
 */

const KEY = 'vedaai:v1';

export type ClassGroup = {
  id: string;
  name: string;
  subject: string;
  createdAt: string;
};

export type Student = {
  id: string;
  name: string;
  roll: string;
  classId: string | null;
  createdAt: string;
};

export type AssignmentStatus = 'assigned' | 'done';

export type Assignment = {
  id: string;
  title: string;
  subject: string;
  classId: string | null;
  dueDate: string | null;
  status: AssignmentStatus;
  notes: string;
  createdAt: string;
};

/** One question's outcome, kept as text so a saved paper stays small. */
export type MarkedQuestion = {
  number: string;
  text: string;
  awarded: number;
  max: number;
  status: string;
  feedback: string;
};

export type MarkedPaper = {
  id: string;
  title: string;
  studentName: string;
  classId: string | null;
  createdAt: string;
  awarded: number;
  max: number;
  answered: number;
  unanswered: number;
  summary: string;
  questions: MarkedQuestion[];
};

/** One signed-in teacher. The top-bar dropdown switches between these. */
export type Profile = {
  id: string;
  name: string;
  schoolName: string;
  schoolLocation: string;
};

export type DB = {
  classes: ClassGroup[];
  students: Student[];
  assignments: Assignment[];
  papers: MarkedPaper[];
  profiles: Profile[];
  activeProfileId: string;
  /** True once the starting roster has been offered, so deletions stick. */
  seeded: boolean;
};

/**
 * The staff room the app ships with. The first entry is the one the Figma
 * shows, so a fresh install renders exactly as before; the others exist so the
 * account dropdown has somewhere to switch to. All three are editable and
 * deletable — they are seed data, not decoration.
 */
export const SEED_PROFILES: Profile[] = [
  { id: 'p-madhur', name: 'Madhur Rastogi', schoolName: 'Delhi Public School', schoolLocation: 'Bokaro Steel City' },
  { id: 'p-ananya', name: 'Ananya Iyer', schoolName: 'Delhi Public School', schoolLocation: 'Bokaro Steel City' },
  { id: 'p-rohit', name: 'Rohit Verma', schoolName: 'Delhi Public School', schoolLocation: 'Bokaro Steel City' },
];

/**
 * A starting roster, so the app has a classroom in it rather than four empty
 * screens. Fixed ids and a fixed timestamp keep this deterministic — the server
 * and the client must render the same thing or hydration complains.
 *
 * These are ordinary records: rename them, delete them, add your own. Once you
 * change anything the seeding never runs again (see `seeded` below).
 */
const SEEDED_AT = '2026-06-01T09:00:00.000Z';

export const SEED_CLASSES: ClassGroup[] = [
  { id: 'c-10a', name: 'Class 10-A', subject: 'Science', createdAt: SEEDED_AT },
  { id: 'c-10b', name: 'Class 10-B', subject: 'Mathematics', createdAt: SEEDED_AT },
];

const roster = (classId: string, names: [string, string][]): Student[] =>
  names.map(([roll, name]) => ({
    id: `s-${classId}-${roll}`,
    name,
    roll,
    classId,
    createdAt: SEEDED_AT,
  }));

export const SEED_STUDENTS: Student[] = [
  ...roster('c-10a', [
    ['1', 'Aarav Sharma'],
    ['2', 'Ananya Gupta'],
    ['3', 'Ishaan Verma'],
    ['4', 'Diya Patel'],
    ['5', 'Kabir Singh'],
    ['6', 'Meera Nair'],
    ['7', 'Rohan Das'],
    ['8', 'Saanvi Reddy'],
    ['9', 'Vihaan Mishra'],
    ['10', 'Zoya Khan'],
  ]),
  ...roster('c-10b', [
    ['1', 'Aditya Rao'],
    ['2', 'Kavya Iyer'],
    ['3', 'Neel Joshi'],
    ['4', 'Priya Menon'],
    ['5', 'Arjun Bose'],
    ['6', 'Tara Chopra'],
  ]),
];

/**
 * Frozen and shared: `useSyncExternalStore` compares snapshots by identity, so
 * the server snapshot has to be one stable object or React re-renders forever.
 */
const EMPTY: DB = Object.freeze({
  classes: SEED_CLASSES,
  students: SEED_STUDENTS,
  assignments: [],
  papers: [],
  profiles: SEED_PROFILES,
  activeProfileId: SEED_PROFILES[0].id,
  seeded: true,
}) as DB;

// ------------------------------------------------------------------ store

let snapshot: DB = EMPTY;
let loaded = false;
let lastError: string | null = null;
const listeners = new Set<() => void>();

function readFromDisk(): DB {
  if (typeof window === 'undefined') return EMPTY;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return EMPTY;
    const parsed = JSON.parse(raw);
    // Anything missing or of the wrong shape falls back to empty rather than
    // crashing the whole app on a half-written or hand-edited value.
    let profiles: Profile[] = Array.isArray(parsed?.profiles)
      ? parsed.profiles.filter((p: any) => p && typeof p.id === 'string' && typeof p.name === 'string')
      : [];

    // Data written before profiles existed carried a single `prefs` object.
    // Fold it into the first seat so nobody loses their name on upgrade.
    if (!profiles.length) {
      const saved = parsed?.prefs ?? {};
      profiles = [
        {
          ...SEED_PROFILES[0],
          name: saved.teacherName ?? SEED_PROFILES[0].name,
          schoolName: saved.schoolName ?? SEED_PROFILES[0].schoolName,
          schoolLocation: saved.schoolLocation ?? SEED_PROFILES[0].schoolLocation,
        },
        ...SEED_PROFILES.slice(1),
      ];
    }

    const activeProfileId = profiles.some((p) => p.id === parsed?.activeProfileId)
      ? parsed.activeProfileId
      : profiles[0].id;

    let classes: ClassGroup[] = Array.isArray(parsed?.classes) ? parsed.classes : [];
    let students: Student[] = Array.isArray(parsed?.students) ? parsed.students : [];

    // Data saved before the roster existed gets it once. Matching on id keeps
    // this idempotent, so a reload before the next write cannot duplicate it —
    // and after any write `seeded` is persisted and it never runs again.
    if (parsed?.seeded !== true) {
      const haveClass = new Set(classes.map((c) => c.id));
      const haveStudent = new Set(students.map((s) => s.id));
      classes = [...SEED_CLASSES.filter((c) => !haveClass.has(c.id)), ...classes];
      students = [...SEED_STUDENTS.filter((s) => !haveStudent.has(s.id)), ...students];
    }

    return {
      classes,
      students,
      assignments: Array.isArray(parsed?.assignments) ? parsed.assignments : [],
      papers: Array.isArray(parsed?.papers) ? parsed.papers : [],
      profiles,
      activeProfileId,
      seeded: true,
    };
  } catch {
    return EMPTY;
  }
}

function emit() {
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): DB {
  if (!loaded) {
    snapshot = readFromDisk();
    loaded = true;
  }
  return snapshot;
}

const getServerSnapshot = (): DB => EMPTY;

/** Applies a change and writes it through. False means the write was rejected. */
function update(fn: (db: DB) => DB): boolean {
  const next = fn(getSnapshot());
  const previous = snapshot;
  snapshot = next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
    lastError = null;
    emit();
    return true;
  } catch (e: any) {
    // Almost always the 5 MB quota. Roll back so the screen matches what is
    // actually saved rather than showing a row that will vanish on reload.
    snapshot = previous;
    lastError =
      e?.name === 'QuotaExceededError'
        ? 'Browser storage is full. Delete a few saved papers and try again.'
        : 'Could not save to browser storage.';
    emit();
    return false;
  }
}

// Another tab changing the data should not leave this one stale.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key !== KEY) return;
    loaded = false;
    snapshot = readFromDisk();
    loaded = true;
    emit();
  });
}

/** The whole database, re-rendering the caller whenever it changes. */
export function useStore(): DB {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

export const getLastError = () => lastError;

export function id(): string {
  const c = typeof crypto !== 'undefined' ? crypto : undefined;
  if (c && 'randomUUID' in c) return c.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

// ---------------------------------------------------------------- actions

export const addClass = (name: string, subject: string) =>
  update((db) => ({
    ...db,
    classes: [
      ...db.classes,
      { id: id(), name: name.trim(), subject: subject.trim(), createdAt: new Date().toISOString() },
    ],
  }));

/** Removing a class orphans its members rather than deleting them. */
export const removeClass = (classId: string) =>
  update((db) => ({
    ...db,
    classes: db.classes.filter((c) => c.id !== classId),
    students: db.students.map((s) => (s.classId === classId ? { ...s, classId: null } : s)),
    assignments: db.assignments.map((a) => (a.classId === classId ? { ...a, classId: null } : a)),
    papers: db.papers.map((p) => (p.classId === classId ? { ...p, classId: null } : p)),
  }));

export const addStudent = (name: string, roll: string, classId: string | null) =>
  update((db) => ({
    ...db,
    students: [
      ...db.students,
      { id: id(), name: name.trim(), roll: roll.trim(), classId, createdAt: new Date().toISOString() },
    ],
  }));

/** Moves a student between classes (or out of one) after the fact. */
export const setStudentClass = (studentId: string, classId: string | null) =>
  update((db) => ({
    ...db,
    students: db.students.map((s) => (s.id === studentId ? { ...s, classId } : s)),
  }));

/** Retitles a class or changes the subject it is taught for. */
export const updateClass = (classId: string, patch: Partial<Pick<ClassGroup, 'name' | 'subject'>>) =>
  update((db) => ({
    ...db,
    classes: db.classes.map((c) => (c.id === classId ? { ...c, ...patch } : c)),
  }));

export const removeStudent = (studentId: string) =>
  update((db) => ({ ...db, students: db.students.filter((s) => s.id !== studentId) }));

export const addAssignment = (a: {
  title: string;
  subject: string;
  classId: string | null;
  dueDate: string | null;
  notes: string;
}) =>
  update((db) => ({
    ...db,
    assignments: [
      ...db.assignments,
      {
        id: id(),
        title: a.title.trim(),
        subject: a.subject.trim(),
        classId: a.classId,
        dueDate: a.dueDate || null,
        status: 'assigned' as AssignmentStatus,
        notes: a.notes.trim(),
        createdAt: new Date().toISOString(),
      },
    ],
  }));

export const setAssignmentStatus = (assignmentId: string, status: AssignmentStatus) =>
  update((db) => ({
    ...db,
    assignments: db.assignments.map((a) => (a.id === assignmentId ? { ...a, status } : a)),
  }));

export const removeAssignment = (assignmentId: string) =>
  update((db) => ({ ...db, assignments: db.assignments.filter((a) => a.id !== assignmentId) }));

export const savePaper = (paper: Omit<MarkedPaper, 'id' | 'createdAt'>) =>
  update((db) => ({
    ...db,
    papers: [{ ...paper, id: id(), createdAt: new Date().toISOString() }, ...db.papers],
  }));

export const removePaper = (paperId: string) =>
  update((db) => ({ ...db, papers: db.papers.filter((p) => p.id !== paperId) }));

export const setActiveProfile = (profileId: string) =>
  update((db) => (db.profiles.some((p) => p.id === profileId) ? { ...db, activeProfileId: profileId } : db));

export const addProfile = (name: string, schoolName?: string, schoolLocation?: string) => {
  const profileId = id();
  const ok = update((db) => {
    const from = db.profiles.find((p) => p.id === db.activeProfileId) ?? SEED_PROFILES[0];
    return {
      ...db,
      profiles: [
        ...db.profiles,
        {
          id: profileId,
          name: name.trim(),
          // A new colleague joins the same school unless told otherwise.
          schoolName: schoolName ?? from.schoolName,
          schoolLocation: schoolLocation ?? from.schoolLocation,
        },
      ],
      activeProfileId: profileId,
    };
  });
  return ok ? profileId : null;
};

/** The last seat cannot be removed — something has to be signed in. */
export const removeProfile = (profileId: string) =>
  update((db) => {
    if (db.profiles.length <= 1) return db;
    const profiles = db.profiles.filter((p) => p.id !== profileId);
    return {
      ...db,
      profiles,
      activeProfileId: db.activeProfileId === profileId ? profiles[0].id : db.activeProfileId,
    };
  });

/** Edits whoever is signed in. */
export const updateActiveProfile = (patch: Partial<Omit<Profile, 'id'>>) =>
  update((db) => ({
    ...db,
    profiles: db.profiles.map((p) => (p.id === db.activeProfileId ? { ...p, ...patch } : p)),
  }));

/** Clear means clear — the roster is not put back. One profile has to remain. */
export const clearAll = () =>
  update(() => ({
    classes: [],
    students: [],
    assignments: [],
    papers: [],
    profiles: SEED_PROFILES,
    activeProfileId: SEED_PROFILES[0].id,
    seeded: true,
  }));

// ---------------------------------------------------------------- helpers

/** Whoever is signed in; never null, because the last seat cannot be deleted. */
export const activeProfileOf = (db: DB): Profile =>
  db.profiles.find((p) => p.id === db.activeProfileId) ?? db.profiles[0] ?? SEED_PROFILES[0];

/** The signed-in profile, re-rendering the caller when it changes. */
export function useActiveProfile(): Profile {
  return activeProfileOf(useStore());
}

export const initialsOf = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('') || 'T';

export const crestOf = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .filter((w) => /^[A-Za-z]/.test(w))
    .slice(0, 3)
    .map((w) => w[0].toUpperCase())
    .join('') || 'SCH';

export const percent = (awarded: number, max: number) =>
  max > 0 ? Math.round((awarded / max) * 100) : 0;

export function formatDate(iso: string | null): string {
  if (!iso) return 'No date';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'No date';
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

/** "Overdue by 2 days" / "Due in 3 days" / "Due today". */
export function dueLabel(iso: string | null): { text: string; overdue: boolean } {
  if (!iso) return { text: 'No due date', overdue: false };
  const due = new Date(iso);
  if (Number.isNaN(due.getTime())) return { text: 'No due date', overdue: false };
  const today = new Date();
  const startOf = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((startOf(due) - startOf(today)) / 86_400_000);
  if (days === 0) return { text: 'Due today', overdue: false };
  if (days > 0) return { text: `Due in ${days} day${days === 1 ? '' : 's'}`, overdue: false };
  const late = -days;
  return { text: `Overdue by ${late} day${late === 1 ? '' : 's'}`, overdue: true };
}

export function exportJson(db: DB) {
  const blob = new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `vedaai-data-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
