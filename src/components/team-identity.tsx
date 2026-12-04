'use client';

import Image from 'next/image';
import { useState, type CSSProperties } from 'react';

export function TeamIdentity({
  name,
  crest,
  color,
  synthetic = false,
}: {
  name: string;
  crest?: string;
  color?: string;
  synthetic?: boolean;
}) {
  const [failedUrl, setFailedUrl] = useState<string>();
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0])
    .join('')
    .toUpperCase();
  const hash = [...name].reduce(
    (value, char) => (Math.imul(value, 31) + char.charCodeAt(0)) >>> 0,
    17,
  );
  const fill =
    color && /^#[0-9a-f]{6}$/i.test(color)
      ? color
      : ['#234f77', '#9c3e45', '#29664d', '#655086', '#9a6522', '#2e6972'][
          hash % 6
        ]!;
  const localCrest =
    crest?.startsWith('/') && !crest.startsWith('//') && crest !== failedUrl;
  return (
    <span className="team">
      <span
        className={`crest ${synthetic ? 'crest-generated' : ''}`}
        aria-hidden="true"
        style={{ '--crest-color': fill } as CSSProperties}
      >
        {localCrest && crest ? (
          <Image
            unoptimized
            src={crest}
            alt=""
            width={30}
            height={34}
            onError={() => setFailedUrl(crest)}
          />
        ) : synthetic ? (
          <svg viewBox="0 0 32 36" width="30" height="34" fill="none">
            <path
              d="M3 3h26v17c0 7-8 11-13 13C11 31 3 27 3 20V3Z"
              fill={fill}
            />
            <path
              d={
                hash % 3 === 0
                  ? 'M7 5h5v22H7zM20 5h5v22h-5z'
                  : hash % 3 === 1
                    ? 'm3 8 26 13v6L3 14Z'
                    : 'M3 9h26v5H3zM3 22h26v4H3z'
              }
              fill="#fff"
              opacity=".2"
            />
            <path
              d="M5 5h22v15c0 6-7 10-11 11C12 30 5 26 5 20V5Z"
              stroke="#fff"
              opacity=".55"
            />
            <text
              x="16"
              y="21"
              textAnchor="middle"
              fill="white"
              fontSize="10"
              fontFamily="sans-serif"
              fontWeight="800"
            >
              {initials}
            </text>
          </svg>
        ) : (
          initials
        )}
      </span>
      <span>{name}</span>
    </span>
  );
}
