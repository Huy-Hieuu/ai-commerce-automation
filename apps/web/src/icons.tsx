import type { ReactNode } from 'react';

/** Line icons on a 20px grid, drawn for this console. They inherit the text colour. */
const PATHS = {
  board: (
    <>
      <rect x="3" y="3.5" width="3.6" height="13" rx="1.2" />
      <rect x="8.2" y="3.5" width="3.6" height="9" rx="1.2" />
      <rect x="13.4" y="3.5" width="3.6" height="11" rx="1.2" />
    </>
  ),
  review: (
    <>
      <rect x="5.5" y="2.5" width="9" height="15" rx="2.2" />
      <path d="m8.9 7.8 3.2 2.2-3.2 2.2z" fill="currentColor" stroke="none" />
    </>
  ),
  products: (
    <>
      <path d="M3.5 10.2V4.6a1.1 1.1 0 0 1 1.1-1.1h5.6l6.3 6.3a1.1 1.1 0 0 1 0 1.6l-5.1 5.1a1.1 1.1 0 0 1-1.6 0z" />
      <circle cx="7.2" cy="7.2" r="1.1" />
    </>
  ),
  batch: (
    <>
      <path d="M10 2.8 3 6.6l7 3.8 7-3.8z" />
      <path d="m3.4 10.2 6.6 3.6 6.6-3.6M3.4 13.6l6.6 3.6 6.6-3.6" />
    </>
  ),
  library: (
    <>
      <rect x="3" y="4" width="14" height="12" rx="2.2" />
      <circle cx="7.3" cy="8.2" r="1.3" />
      <path d="m3.6 14 3.9-3.6 3 2.6 2.4-2 3.5 3" />
    </>
  ),
  publishing: (
    <>
      <path d="M17 3 9.2 10.8M17 3l-4.8 14-3-6.2L3 7.8z" />
    </>
  ),
  analytics: (
    <>
      <path d="M3.5 16.5h13" />
      <rect x="4.6" y="9.5" width="2.6" height="4.5" rx="0.8" />
      <rect x="8.7" y="5" width="2.6" height="9" rx="0.8" />
      <rect x="12.8" y="7.5" width="2.6" height="6.5" rx="0.8" />
    </>
  ),
  capacity: (
    <>
      <path d="M3.6 14.5a6.9 6.9 0 1 1 12.8 0" />
      <path d="m10 11 3-3.8" />
      <circle cx="10" cy="11.4" r="1.1" fill="currentColor" stroke="none" />
    </>
  ),
  sun: (
    <>
      <circle cx="10" cy="10" r="3.2" />
      <path d="M10 2.8v1.7M10 15.5v1.7M2.8 10h1.7M15.5 10h1.7M4.9 4.9l1.2 1.2M13.9 13.9l1.2 1.2M4.9 15.1l1.2-1.2M13.9 6.1l1.2-1.2" />
    </>
  ),
  moon: <path d="M16.2 11.7A6.5 6.5 0 0 1 8.3 3.8a6.5 6.5 0 1 0 7.9 7.9z" />,
  menu: <path d="M3.5 6h13M3.5 10h13M3.5 14h13" />,
  close: <path d="m5 5 10 10M15 5 5 15" />,
  check: <path d="m4.5 10.4 3.6 3.6 7.4-7.8" />,
  alert: (
    <>
      <path d="M10 3.2 2.8 16h14.4z" />
      <path d="M10 8.2v3.6M10 13.9v.100" />
    </>
  ),
  arrow: <path d="M4 10h12M11.5 5.5 16 10l-4.5 4.5" />,
  docs: (
    <>
      <path d="M4.5 3.5h8.2l2.8 2.8v10.2h-11z" />
      <path d="M7.2 9h5.6M7.2 12h5.6" />
    </>
  ),
  retry: (
    <>
      <path d="M16 10a6 6 0 1 1-1.9-4.4" />
      <path d="M16.2 3.4v3.4h-3.4" />
    </>
  ),
  plus: <path d="M10 4v12M4 10h12" />,
  clock: (
    <>
      <circle cx="10" cy="10" r="6.7" />
      <path d="M10 6.2V10l2.5 1.6" />
    </>
  ),
  shield: (
    <>
      <path d="M10 2.8 4 5v4.6c0 3.5 2.4 6.3 6 7.6 3.6-1.3 6-4.1 6-7.6V5z" />
      <path d="m7.4 9.9 1.9 1.9 3.4-3.6" />
    </>
  ),
  upload: (
    <>
      <path d="M10 13V3.8M6.3 7.3 10 3.6l3.7 3.7" />
      <path d="M3.8 12.5v2.7a1.3 1.3 0 0 0 1.3 1.3h9.8a1.3 1.3 0 0 0 1.3-1.3v-2.7" />
    </>
  ),
  music: (
    <>
      <path d="M7.5 14.5V4.8l8-1.6v9.6" />
      <circle cx="5.6" cy="14.6" r="1.9" />
      <circle cx="13.6" cy="12.9" r="1.9" />
    </>
  ),
  inbox: (
    <>
      <path d="M3 11.5 5.3 4.5h9.4l2.3 7v3.3a1.2 1.2 0 0 1-1.2 1.2H4.2A1.2 1.2 0 0 1 3 14.8z" />
      <path d="M3 11.5h4.2l.9 1.8h3.8l.9-1.8H17" />
    </>
  ),
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  return (
    <svg
      className="icon"
      viewBox="0 0 20 20"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {PATHS[name]}
    </svg>
  );
}
