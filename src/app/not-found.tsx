import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="standalone">
      <h1>Selección no disponible</h1>
      <p>
        La organización, temporada, competición, fase o grupo no existe en este
        contexto.
      </p>
      <Link href="/">Volver al inicio</Link>
    </main>
  );
}
