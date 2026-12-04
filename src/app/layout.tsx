import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Fútbol amateur · Competiciones',
  description: 'Competiciones, partidos y resultados de tu organización.',
  robots: { index: false, follow: false },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
