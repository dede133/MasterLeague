'use client';

import { useRouter } from 'next/navigation';
import { useTransition } from 'react';

export function ContextSelect({
  label,
  value,
  options,
}: {
  label: string;
  value: string;
  options: { label: string; href: string }[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <label className="context-select">
      {label}
      <select
        aria-label={label}
        value={value}
        aria-busy={pending}
        onChange={(event) => {
          const href = event.target.value;
          event.target.closest('details')?.removeAttribute('open');
          startTransition(() => router.push(href));
        }}
      >
        {options.map((option) => (
          <option key={option.href} value={option.href}>
            {option.label}
          </option>
        ))}
      </select>
      {pending && <span role="status">Cambiando selección…</span>}
    </label>
  );
}
