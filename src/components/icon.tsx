import type { SVGProps } from 'react';

const paths = {
  home: 'm3 10 9-7 9 7M5 9v12h5v-6h4v6h5V9',
  trophy:
    'M8 3h8v6a4 4 0 0 1-8 0V3ZM8 5H4v2a4 4 0 0 0 4 4m8-6h4v2a4 4 0 0 1-4 4M12 13v6m-4 2h8',
  calendar:
    'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Zm2-3v6m10-6v6M3 11h18m-14 4h3m4 0h3',
  table: 'M3 4h18v16H3V4Zm0 5h18M8 9v11m7-11v11M3 14h18',
  info: 'M12 11v6m0-10v1M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',
  chevron: 'm7 10 5 5 5-5',
  pitch:
    'M3 4h18v16H3V4Zm9 0v16M3 8h4v8H3m18-8h-4v8h4M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
};
export function Icon({
  name,
  ...props
}: { name: keyof typeof paths } & SVGProps<SVGSVGElement>) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <path d={paths[name]} />
    </svg>
  );
}
