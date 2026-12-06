import Link from 'next/link';
import type { PortalData } from '../db/portal';
import {
  type PublicationView,
  type Selection,
  sportsHref,
} from '../application/sports-view';
import { EmptyState } from './sports';

export const publicationLabels: Record<PublicationView, string> = {
  documentos: 'Reglamentos y documentos',
  comite: 'Comité',
  sanciones: 'Sanciones',
  informacion: 'Información y contacto',
  destacados: 'Jugadores destacados',
};
type ProvenanceValue =
  PortalData['publications']['documents'][number]['provenance'];
export function Provenance({ value }: { value: ProvenanceValue }) {
  if (!value) return <p>Procedencia no disponible.</p>;
  return (
    <details className="match-details">
      <summary>Procedencia</summary>
      <p>
        {value.kind === 'synthetic'
          ? 'Datos sintéticos'
          : 'Publicación de fuente oficial'}{' '}
        · {value.source} · {value.locator} · Consulta:{' '}
        {value.observedAt.toISOString()}
      </p>
    </details>
  );
}
const date = (value: Date | null) =>
  value ? value.toISOString().slice(0, 10) : 'Fecha no informada';
const categoryNames: Record<string, string> = {
  competition: 'Reglamento de competición',
  disciplinary: 'Reglamento disciplinario',
  specific: 'Normativa específica',
  information: 'Información',
};

export function PublicationsPage({
  data,
  view,
  base,
  selection,
}: {
  data: PortalData;
  view: PublicationView;
  base: string;
  selection: Selection;
}) {
  const p = data.publications;
  const scope = (row: {
    seasonId: string | null;
    competitionId: string | null;
  }) =>
    [
      data.catalog.seasons.find((s) => s.id === row.seasonId)?.label,
      data.catalog.competitions.find((c) => c.id === row.competitionId)?.name,
    ]
      .filter(Boolean)
      .join(' · ') || 'Organización';
  const document = (id: string | null) => {
    const doc = p.documents.find((d) => d.id === id);
    return doc ? (
      <p>
        <a href={doc.href}>Abrir {doc.title}</a>
      </p>
    ) : null;
  };
  if (view === 'informacion')
    return (
      <section className="panel publication-content">
        <h2>{data.catalog.organization.name}</h2>
        {p.information ? (
          <>
            <p>{p.information.description}</p>
            <dl>
              {(
                [
                  ['Contacto', p.information.contact],
                  [
                    'Correo electrónico',
                    p.information.email ? (
                      <a href={`mailto:${p.information.email}`}>
                        {p.information.email}
                      </a>
                    ) : null,
                  ],
                  [
                    'Teléfono',
                    p.information.phone ? (
                      <a
                        href={`tel:${p.information.phone.replace(/[^+\d]/g, '')}`}
                      >
                        {p.information.phone}
                      </a>
                    ) : null,
                  ],
                  ['Dirección', p.information.address],
                  ['Horario de atención', p.information.hours],
                  [
                    'Página web oficial',
                    p.information.website ? (
                      <a href={p.information.website}>
                        {p.information.website}
                      </a>
                    ) : null,
                  ],
                ] as const
              )
                .filter(([, value]) => value)
                .map(([label, value]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
            </dl>
            {!!p.information.links?.length && (
              <ul>
                {p.information.links.map((link) => (
                  <li key={link.href}>
                    <a href={link.href}>{link.label}</a>
                  </li>
                ))}
              </ul>
            )}
            <Provenance value={p.information.provenance} />
          </>
        ) : (
          <EmptyState>No hay datos de contacto publicados.</EmptyState>
        )}
        {!!p.facilities.length && (
          <>
            <h3>Instalaciones</h3>
            <ul>
              {p.facilities.map((f) => (
                <li key={f.id}>{f.name}</li>
              ))}
            </ul>
          </>
        )}
      </section>
    );
  if (view === 'documentos')
    return (
      <div className="full-sports-page">
        <h2>Documentación publicada</h2>
        {!p.documents.length && (
          <EmptyState>
            No hay documentos publicados para esta selección.
          </EmptyState>
        )}
        {p.documents.map((d) => (
          <article className="panel publication-content" key={d.id}>
            <h3>
              <a href={d.href}>{d.title}</a>
            </h3>
            <p>
              {categoryNames[d.category] ?? d.category} · {scope(d)} ·{' '}
              {date(d.publishedAt)}
            </p>
            {d.description && <p>{d.description}</p>}
            <p>
              Versión: {d.version ?? 'No informada'}. Vigencia no acreditada.
            </p>
            <Provenance value={d.provenance} />
          </article>
        ))}
      </div>
    );
  if (view === 'comite')
    return (
      <div className="full-sports-page">
        <h2>Publicaciones del comité</h2>
        {!p.bulletins.length && (
          <EmptyState>No hay información del comité publicada.</EmptyState>
        )}
        {p.bulletins.map((b) => (
          <article className="panel publication-content" key={b.id}>
            <h3>{b.title}</h3>
            <p>
              {{
                general: 'Información general',
                announcement: 'Comunicado',
                resolution: 'Resolución',
              }[b.kind] ?? b.kind}{' '}
              · {scope(b)} · {date(b.publishedAt)}
            </p>
            <p className="publication-body">{b.body}</p>
            {document(b.documentId)}
            {b.href && (
              <p>
                <a href={b.href}>Enlace asociado a {b.title}</a>
              </p>
            )}
            <Provenance value={b.provenance} />
          </article>
        ))}
      </div>
    );
  if (view === 'destacados')
    return (
      <div className="full-sports-page">
        <h2>Rankings y reconocimientos publicados</h2>
        {!p.recognitions.length && (
          <EmptyState>No hay reconocimientos publicados.</EmptyState>
        )}
        {Array.from(new Set(p.recognitions.map((r) => r.rankingName))).map(
          (name) => (
            <section className="panel publication-content" key={name}>
              <h3>{name}</h3>
              <ol className="recognitions">
                {p.recognitions
                  .filter((r) => r.rankingName === name)
                  .sort(
                    (a, b) =>
                      (a.rank ?? Infinity) - (b.rank ?? Infinity) ||
                      a.id.localeCompare(b.id),
                  )
                  .map((r) => (
                    <li key={r.id}>
                      <p>
                        <strong>{r.playerName}</strong> ·{' '}
                        {p.teams.find((t) => t.id === r.teamId)?.name ??
                          'Equipo no informado'}
                      </p>
                      <p>
                        Posición: {r.rank ?? 'No informada'}
                        {r.value !== null
                          ? ` · ${r.value} ${r.unit ?? ''}`
                          : ''}{' '}
                        · {scope(r)} · {date(r.publishedAt)}
                      </p>
                      <Provenance value={r.provenance} />
                    </li>
                  ))}
              </ol>
            </section>
          ),
        )}
      </div>
    );
  const competitionRows = p.sanctions.filter(
    (s) => !selection.competicion || s.competitionId === selection.competicion,
  );
  const rows = competitionRows.filter(
    (s) =>
      (!selection.equipo || s.teamId === selection.equipo) &&
      (!selection.jornada || s.roundId === selection.jornada),
  );
  const filter = (
    label: string,
    key: 'competicion' | 'equipo' | 'jornada',
    options: { id: string; name: string }[],
  ) =>
    options.length ? (
      <label className="context-select">
        {label}
        <select
          name={key}
          defaultValue={selection[key] ?? ''}
          aria-label={label}
        >
          <option value="">Todas las opciones</option>
          {options.map((o) => (
            <option key={o.id} value={o.id}>
              {o.name}
            </option>
          ))}
        </select>
      </label>
    ) : null;
  return (
    <div className="full-sports-page">
      <h2>Información disciplinaria publicada</h2>
      <form
        method="get"
        action={sportsHref(base, view)}
        className="sports-toolbar scorer-search"
      >
        {filter(
          'Competición',
          'competicion',
          data.catalog.competitions
            .filter((c) => p.sanctions.some((s) => s.competitionId === c.id))
            .map((c) => ({ id: c.id, name: c.name })),
        )}
        {filter(
          'Equipo',
          'equipo',
          p.teams.filter((t) => p.sanctions.some((s) => s.teamId === t.id)),
        )}
        {filter(
          'Jornada',
          'jornada',
          data.sports.rounds
            .filter((r) => p.sanctions.some((s) => s.roundId === r.id))
            .map((r) => ({
              id: r.id,
              name: `${data.stages.find((s) => s.id === r.stageId)?.name} · ${r.label}`,
            })),
        )}
        {!!p.sanctions.length && <button type="submit">Aplicar filtros</button>}
        {!!Object.keys(selection).length && (
          <Link href={sportsHref(base, view)}>Limpiar filtros</Link>
        )}
      </form>
      {!rows.length && (
        <EmptyState>
          No hay sanciones estructuradas en esta selección. Consulta los
          documentos disciplinarios disponibles.
        </EmptyState>
      )}
      {rows.map((s) => (
        <article className="panel publication-content" key={s.id}>
          <h3>{s.kind}</h3>
          <p>
            {scope(s)} · {date(s.publishedAt)}
          </p>
          <p>
            {p.teams.find((t) => t.id === s.teamId)?.name ??
              'Equipo no informado'}
            {s.playerName ? ` · ${s.playerName}` : ''}
            {s.roundId
              ? ` · ${data.sports.rounds.find((r) => r.id === s.roundId)?.label ?? 'Jornada no disponible'}`
              : ''}
          </p>
          <p>{s.description}</p>
          <p>Estado: {s.status ?? 'No informado'}</p>
          {document(s.documentId)}
          <Provenance value={s.provenance} />
        </article>
      ))}
      {p.documents
        .filter((d) => d.category === 'disciplinary')
        .map((d) => (
          <p key={d.id}>
            <a href={d.href}>{d.title}</a> · Documento disciplinario; no implica
            una sanción individual.
          </p>
        ))}
    </div>
  );
}
