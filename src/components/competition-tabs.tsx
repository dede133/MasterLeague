'use client';

import { useEffect, useRef, type ReactNode } from 'react';

/** Keep the active sports section visible without scrolling the document. */
export function CompetitionTabs({
  active,
  children,
}: {
  active: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const nav = ref.current;
    if (!nav) return;
    const reveal = () => {
      const current = nav.querySelector<HTMLElement>('[aria-current="page"]');
      if (!current) return;
      const box = nav.getBoundingClientRect();
      const item = current.getBoundingClientRect();
      if (item.right > box.right) nav.scrollLeft += item.right - box.right + 8;
      else if (item.left < box.left) nav.scrollLeft -= box.left - item.left + 8;
    };
    reveal();
    const observer = new ResizeObserver(reveal);
    observer.observe(nav);
    return () => observer.disconnect();
  }, [active]);
  return (
    <nav
      ref={ref}
      className="competition-tabs"
      aria-label="Apartados de competición"
    >
      {children}
    </nav>
  );
}
