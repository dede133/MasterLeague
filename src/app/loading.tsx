export default function Loading() {
  return (
    <main className="standalone" aria-busy="true">
      <h1>Cargando competición…</h1>
      <p role="status">Consultando la información de la selección.</p>
      <div className="loading-placeholder" />
    </main>
  );
}
