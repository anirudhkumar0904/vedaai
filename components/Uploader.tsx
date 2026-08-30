'use client';

import { useCallback, useRef, useState } from 'react';
import { ArrowRight, Upload, X } from 'lucide-react';
import AppShell from './AppShell';
import TeacherMark from './TeacherMark';

const ACCEPT = 'application/pdf,image/png,image/jpeg,image/webp';
const MAX_MB = 10;

function FileChip({ files, onClear }: { files: File[]; onClear: () => void }) {
  const totalMb = files.reduce((s, f) => s + f.size, 0) / 1024 / 1024;
  const name = files.length === 1 ? files[0].name : `${files.length} files`;
  return (
    <div className="relative flex items-center gap-2.5 rounded-panel bg-white px-3 py-2.5 shadow-card">
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-md bg-miss-soft text-[9px] font-bold text-miss">
        PDF
      </span>
      <span className="min-w-0">
        <span className="block truncate text-[13px] font-semibold">{name}</span>
        <span className="block text-[11px] text-ink-3">
          {totalMb.toFixed(1)}MB &nbsp;•&nbsp; {files.length} file{files.length === 1 ? '' : 's'}
        </span>
      </span>
      <button
        onClick={onClear}
        aria-label={`Remove ${name}`}
        className="absolute -right-2 -top-2 grid h-5 w-5 place-items-center rounded-full bg-ink text-white transition hover:bg-ink-2"
      >
        <X size={11} />
      </button>
    </div>
  );
}

function Slot({
  label,
  files,
  onFiles,
  onClear,
}: {
  label: string;
  files: File[];
  onFiles: (f: File[]) => void;
  onClear: () => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);

  const take = useCallback(
    (list: FileList | null) => {
      if (list?.length) onFiles(Array.from(list));
    },
    [onFiles]
  );

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        take(e.dataTransfer.files);
      }}
      className={`grid min-h-[132px] place-items-center rounded-panel border border-dashed px-4 py-6 transition ${
        over ? 'border-brand bg-brand-soft' : 'border-[#D4D4D8] bg-white'
      }`}
    >
      {files.length ? (
        <FileChip files={files} onClear={onClear} />
      ) : (
        <button
          type="button"
          onClick={() => input.current?.click()}
          className="flex flex-col items-center gap-2.5"
        >
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-canvas text-ink-2">
            <Upload size={16} />
          </span>
          <span className="text-[13px] font-semibold">
            Upload <span className="text-brand">{label}</span>
          </span>
          <span className="text-[11px] text-ink-3">Max {MAX_MB}MB</span>
        </button>
      )}
      <input
        ref={input}
        type="file"
        multiple
        accept={ACCEPT}
        className="sr-only"
        onChange={(e) => take(e.target.files)}
      />
    </div>
  );
}

export default function Uploader({
  onStart,
  error,
}: {
  onStart: (q: File[], a: File[]) => void;
  error: string | null;
}) {
  const [qFiles, setQFiles] = useState<File[]>([]);
  const [aFiles, setAFiles] = useState<File[]>([]);
  const ready = qFiles.length > 0 && aFiles.length > 0;

  return (
    <AppShell>
      <div className="thin-scroll flex-1 overflow-y-auto bg-gradient-to-b from-white to-canvas/60">
        <div className="rise mx-auto w-full max-w-[760px] px-6 py-12 text-center">
          <h1 className="text-[30px] font-extrabold leading-tight tracking-tight sm:text-[34px]">
            Upload{' '}
            <span className="rounded-md bg-brand-soft px-1.5 text-brand">
              Question Paper &amp; Answer Sheets
            </span>
          </h1>
          <p className="mt-2 text-[14px] text-ink-3">Upload both files to get started</p>

          <div className="mt-7">
            <TeacherMark />
          </div>

          <div className="mt-8 rounded-card border border-rule bg-canvas/60 p-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <Slot
                label="Question Paper"
                files={qFiles}
                onFiles={setQFiles}
                onClear={() => setQFiles([])}
              />
              <Slot
                label="Answer Sheet"
                files={aFiles}
                onFiles={setAFiles}
                onClear={() => setAFiles([])}
              />
            </div>
          </div>

          {error && (
            <p className="mt-5 rounded-panel border border-miss/30 bg-miss-soft px-4 py-2.5 text-left text-[13px] text-miss">
              {error}
            </p>
          )}

          <button
            type="button"
            disabled={!ready}
            onClick={() => onStart(qFiles, aFiles)}
            className={`mt-7 inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-[14px] font-semibold transition ${
              ready
                ? 'bg-ink text-white hover:brightness-110'
                : 'cursor-not-allowed bg-[#D4D4D8] text-white'
            }`}
          >
            Start Mapping
            <ArrowRight size={15} />
          </button>

          <p className="mt-3 text-[12px] text-ink-3">
            Once both files are uploaded, you&rsquo;ll able to map answers with questions
          </p>
        </div>
      </div>
    </AppShell>
  );
}
