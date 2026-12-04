import type { CSSProperties } from 'react';

// Presentation configuration only. Database branding takes precedence; no sporting logic.
const organizationThemes: Record<string, string> = {
  'demo-a': '#166348',
  'demo-b': '#314ca0',
};

export function brandStyle(
  slug: string,
  configuredColor?: string,
): CSSProperties {
  const accent =
    configuredColor && /^#[0-9a-f]{6}$/i.test(configuredColor)
      ? configuredColor
      : (organizationThemes[slug] ?? '#166348');
  const rgb = [1, 3, 5].map(
    (offset) => parseInt(accent.slice(offset, offset + 2), 16) / 255,
  );
  const luminance = rgb.map((v) =>
    v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4,
  );
  const l =
    0.2126 * luminance[0]! + 0.7152 * luminance[1]! + 0.0722 * luminance[2]!;
  // Use the brand as a surface, with a contrast-safe foreground even for bright brands.
  return {
    '--accent': accent,
    '--accent-ink': l > 0.183 ? '#17231d' : accent,
    '--on-accent': l > 0.179 ? '#000000' : '#ffffff',
  } as CSSProperties;
}
