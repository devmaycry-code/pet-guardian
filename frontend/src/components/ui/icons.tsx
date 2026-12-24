import type { ReactNode } from 'react';

const paths = {
  home: <path d="M3 11 12 4l9 7M5.5 9.5V20h13V9.5M10 20v-5h4v5" />,
  paw: (
    <g fill="currentColor" stroke="none">
      <ellipse cx="5" cy="11" rx="2" ry="2.7" />
      <ellipse cx="9.4" cy="6.4" rx="2" ry="2.8" />
      <ellipse cx="14.6" cy="6.4" rx="2" ry="2.8" />
      <ellipse cx="19" cy="11" rx="2" ry="2.7" />
      <path d="M12 11.5c-3 0-5.6 3.2-5.6 5.7 0 1.8 1.3 2.8 2.9 2.8 1.1 0 1.7-.5 2.7-.5s1.6.5 2.7.5c1.6 0 2.9-1 2.9-2.8 0-2.5-2.6-5.7-5.6-5.7Z" />
    </g>
  ),
  user: (
    <path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4.5 20.5c.6-3.8 3.6-6 7.5-6s6.9 2.2 7.5 6" />
  ),
  bell: (
    <path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15ZM10 20.5a2.2 2.2 0 0 0 4 0" />
  ),
  chat: (
    <path d="M3 4h12v8.5H8.5L5.5 15v-2.5H3ZM18 8.5h3V17h-2.5v2.5l-3-2.5H10v-1.5" />
  ),
  comment: <path d="M4 5h16v11.5h-8.5L7 20.5v-4H4Z" />,
  bookmark: <path d="M6.5 4h11v16L12 16l-5.5 4Z" />,
  heart: (
    <path d="M12 20S4 15.2 4 9.3A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 8 2.3C20 15.2 12 20 12 20Z" />
  ),
  receipt: <path d="M6 3.5h12V21l-3-2-3 2-3-2-3 2ZM9 8h6M9 12h6" />,
  board: <path d="M4 5h16v14H4ZM4 10h16M10 10v9" />,
  shield: (
    <path d="M12 3.5 5 6v5.5c0 4.3 2.9 7.4 7 9 4.1-1.6 7-4.7 7-9V6ZM8.8 12l2.3 2.3 4.2-4.5" />
  ),
  shieldOff: (
    <path d="M12 3.5 5 6v5.5c0 4.3 2.9 7.4 7 9 4.1-1.6 7-4.7 7-9V6ZM12 8.5v4M12 15.6v.1" />
  ),
  pin: (
    <path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0C18.5 15 12 21 12 21ZM12 12.3a2.3 2.3 0 1 0 0-4.6 2.3 2.3 0 0 0 0 4.6Z" />
  ),
  search: (
    <path d="M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13ZM15.5 15.5 20.5 20.5" />
  ),
  flag: <path d="M6 21V4h12l-2.5 4L18 12H6" />,
  syringe: (
    <path d="m15 3 6 6M18 6l-3 3M8 9l7 7M9.5 7.5l7 7-6 6H4.5v-6ZM4.5 19.5 2.5 21.5" />
  ),
  star: (
    <path d="m12 4 2.5 5 5.5.8-4 3.9.9 5.5-4.9-2.6-4.9 2.6.9-5.5-4-3.9 5.5-.8Z" />
  ),
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof paths;

export function Icon({
  name,
  className = 'size-5',
}: {
  name: IconName;
  className?: string;
}) {
  return (
    <svg
      aria-hidden="true"
      className={`shrink-0 ${className}`}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.8"
      viewBox="0 0 24 24"
    >
      {paths[name]}
    </svg>
  );
}
