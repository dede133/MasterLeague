'use client';

import Link from 'next/link';

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="standalone">
      <h1>No se pudo cargar la información</h1>
      <p role="alert">
        La base de datos no está disponible. Vuelve a intentarlo en unos
        instantes.
      </p>
      <div className="actions">
        <button onClick={reset}>Reintentar</button>
        <Link href="/">Volver al inicio</Link>
      </div>
    </main>
  );
}
