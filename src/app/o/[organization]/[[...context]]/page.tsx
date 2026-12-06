import Link from 'next/link';
import { notFound } from 'next/navigation';
import { loadPortal } from '../../../../db/portal';
import { Portal } from '../../../../components/portal';
import {
  isPublicationView,
  splitSportsPath,
  validateSelection,
} from '../../../../application/sports-view';

export const dynamic = 'force-dynamic';
export default async function OrganizationPage({
  params,
  searchParams,
}: {
  params: Promise<{ organization: string; context?: string[] }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { organization, context = [] } = await params;
  const parsed = splitSportsPath(context);
  const data = await loadPortal(organization, parsed.context);
  if (
    !data ||
    (parsed.view !== 'resumen' &&
      !isPublicationView(parsed.view) &&
      !data.competition)
  )
    notFound();
  const selection = validateSelection(data, parsed.view, await searchParams);
  if (!selection)
    return (
      <main className="standalone">
        <h1>Selección no válida</h1>
        <p role="alert">
          La jornada, el equipo, la fuente o los filtros no están disponibles en
          este contexto, o los parámetros no son válidos.
        </p>
        <Link
          href={`/o/${encodeURIComponent(organization)}/${parsed.context.map(encodeURIComponent).join('/')}${parsed.view === 'resumen' ? '' : `/${parsed.view}`}`}
        >
          Restablecer selección
        </Link>
      </main>
    );
  return <Portal data={data} view={parsed.view} selection={selection} />;
}
