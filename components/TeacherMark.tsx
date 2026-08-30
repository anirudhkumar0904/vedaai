'use client';

import { useEffect, useState } from 'react';
import { CloudUpload, Clock, ListTodo, Settings } from 'lucide-react';

/**
 * The complete mark exported from Figma: both peach rings, the character, and
 * the four badges, on a transparent background. If it is ever missing, the
 * fallback below rebuilds the same composition from primitives so the page
 * never shows a hole.
 */
const ASSET = '/teacher-mark.png';

const BADGES = [
  { Icon: Clock, left: 64.4, top: 14.4, label: 'Timed' },
  { Icon: ListTodo, left: 13.3, top: 37.7, label: 'Questions' },
  { Icon: CloudUpload, left: 85.6, top: 65.2, label: 'Upload' },
  { Icon: Settings, left: 33.1, top: 85.8, label: 'Settings' },
];

function Fallback() {
  return (
    <>
      <span className="absolute inset-0 rounded-full bg-[#FBE7DC]" />
      <span className="absolute inset-[11%] rounded-full bg-[#F5C9B4]" />
      <span className="absolute inset-[19%] overflow-hidden rounded-full bg-white">
        <svg viewBox="26 42 148 158" className="h-full w-full" role="img" aria-label="Teacher">
          <rect x="0" y="0" width="200" height="200" fill="#fff" />
          <path d="M36 200c0-34 28-52 64-52s64 18 64 52z" fill="#3A3F47" />
          <path d="M100 148c10 0 19 2 27 5l-27 30-27-30c8-3 17-5 27-5z" fill="#F4F5F7" />
          <path d="M100 152l-8 12 8 10 8-10z" fill="#9AA2AE" />
          <path d="M88 120h24v22H88z" fill="#E8B896" />
          <ellipse cx="100" cy="92" rx="30" ry="34" fill="#F3C9A8" />
          <path d="M100 52c21 0 34 14 34 34 0 8-2 15-4 20l-5-26c-9 5-34 7-46 0l-4 26c-3-5-5-12-5-20 0-20 12-34 30-34z" fill="#4A3227" />
          <g fill="none" stroke="#2C3138" strokeWidth="3">
            <circle cx="88" cy="92" r="11" />
            <circle cx="113" cy="92" r="11" />
            <path d="M99 92h3M77 90l-8-2M124 90l8-2" />
          </g>
          <path d="M92 108c5 4 11 4 16 0" stroke="#C4816A" strokeWidth="2.5" fill="none" strokeLinecap="round" />
          <path d="M62 178l38-10 38 10v22H62z" fill="#E9EDF2" />
          <path d="M62 178l38-10v32l-38 8z" fill="#F7F9FB" />
        </svg>
      </span>
      {BADGES.map(({ Icon, left, top, label }) => (
        <span
          key={label}
          title={label}
          className="absolute grid h-[11%] w-[11%] min-h-[26px] min-w-[26px] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-brand text-white ring-[3px] ring-white"
          style={{ left: `${left}%`, top: `${top}%` }}
        >
          <Icon size={13} strokeWidth={2.4} />
        </span>
      ))}
    </>
  );
}

export default function TeacherMark() {
  // The asset is probed rather than rendered-and-caught: a missing image errors
  // while the server HTML is still parsing, before React attaches onError, so
  // the handler would never fire and a broken image would show.
  const [asset, setAsset] = useState<string | null>(null);

  useEffect(() => {
    const img = new Image();
    img.onload = () => setAsset(ASSET);
    img.src = ASSET;
  }, []);

  return (
    <div className="relative mx-auto aspect-square w-[168px] sm:w-[188px]">
      {asset ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={asset} alt="Teacher" className="h-full w-full object-contain" />
      ) : (
        <Fallback />
      )}
    </div>
  );
}
