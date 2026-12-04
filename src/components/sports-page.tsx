import Link from 'next/link';
import type { PortalData } from '../db/portal';
import {
  fixtureSelection,
  sportsHref,
  standingsScopes,
  type Selection,
  type SportsView,
  type StandingView,
} from '../application/sports-view';
import { ContextSelect } from './context-select';
import { EmptyState, MatchList, SectionHeading, TeamIdentity } from './sports';
import { Icon } from './icon';

const fieldLabels: Record<string, string> = {
  played: 'PJ',
  won: 'V',
  drawn: 'E',
  lost: 'D',
  goalsFor: 'GF',
  goalsAgainst: 'GC',
  goalDifference: 'DG',
  points: 'Puntos',
  rank: 'Posición',
  presence: 'Presencia',
};
const reasons: Record<string, string> = {
  'unknown-tiebreakers': 'Desempates no informados.',
  'unresolved-tie': 'Empates deportivos sin resolver; se comparten posiciones.',
  'unknown-cutoff': 'Corte de jornada desconocido.',
  'unfinished-matches-within-cutoff':
    'Hay encuentros sin finalizar dentro del corte.',
  'scheduling-warnings': 'La programación tiene avisos que requieren revisión.',
};
const ruleLabels: Record<string, string> = {
  goalDifference: 'diferencia de goles',
  goalsFor: 'goles a favor',
  goalsAgainst: 'menos goles en contra',
  wins: 'victorias',
};
export const viewLabels = {
  calendario: 'Calendario',
  resultados: 'Resultados',
  clasificacion: 'Clasificación',
};
function phaseName(data: PortalData, id: string, groupId?: string | null) {
  const stage = data.stages.find((s) => s.id === id);
  return [
    data.divisions.find((d) => d.id === stage?.divisionId)?.name ?? stage?.name,
    data.groups.find((g) => g.id === groupId)?.name,
  ]
    .filter(Boolean)
    .join(' · ');
}

export function SportsPage({
  data,
  view,
  base,
  selection,
}: {
  data: PortalData;
  view: SportsView;
  base: string;
  selection: Selection;
}) {
  if (view === 'clasificacion')
    return <StandingsPage data={data} base={base} selection={selection} />;
  const fixture = fixtureSelection(data, view, selection);
  const effective = {
    ...selection,
    jornada: selection.jornada ?? fixture.selected?.id,
  };
  const selectedTeam = fixture.teams.find((t) => t.id === selection.equipo);
  const contextLabel = (id: string, groupId: string | null) =>
    data.stage
      ? (data.groups.find((g) => g.id === groupId)?.name ?? '')
      : phaseName(data, id, groupId);
  return (
    <div className="full-sports-page">
      <div className="sports-toolbar">
        <h2>{viewLabels[view]}</h2>
        <ContextSelect
          label="Equipo"
          value={sportsHref(base, view, effective)}
          options={[
            {
              label: 'Todos los equipos',
              href: sportsHref(base, view, { ...effective, equipo: undefined }),
            },
            ...fixture.teams.map((team) => ({
              label: team.name,
              href: sportsHref(base, view, { ...effective, equipo: team.id }),
            })),
          ]}
        />
      </div>
      {!!data.sports.rounds.length && (
        <nav className="round-controls" aria-label="Navegación por jornadas">
          {fixture.previous ? (
            <Link
              className="round-arrow previous"
              href={sportsHref(base, view, {
                ...effective,
                jornada: fixture.previous.id,
              })}
              aria-label="Jornada anterior"
            >
              <Icon name="chevron" />
              <span>Anterior</span>
            </Link>
          ) : (
            <span
              className="round-arrow previous"
              aria-disabled="true"
              aria-label="Jornada anterior"
            >
              <Icon name="chevron" />
              <span>Anterior</span>
            </span>
          )}
          <ContextSelect
            label="Jornada"
            value={sportsHref(base, view, effective)}
            options={[
              ...data.sports.rounds.map((round) => ({
                label: `${data.stage ? '' : `${phaseName(data, round.stageId)} · `}${round.label}`,
                href: sportsHref(base, view, {
                  ...effective,
                  jornada: round.id,
                }),
              })),
              {
                label: 'Temporada completa',
                href: sportsHref(base, view, {
                  ...effective,
                  jornada: 'todas',
                }),
              },
            ]}
          />
          {fixture.next ? (
            <Link
              className="round-arrow next"
              href={sportsHref(base, view, {
                ...effective,
                jornada: fixture.next.id,
              })}
              aria-label="Jornada siguiente"
            >
              <span>Siguiente</span>
              <Icon name="chevron" />
            </Link>
          ) : (
            <span
              className="round-arrow next"
              aria-disabled="true"
              aria-label="Jornada siguiente"
            >
              <span>Siguiente</span>
              <Icon name="chevron" />
            </span>
          )}
        </nav>
      )}
      <p className="fixture-context">
        {selectedTeam ? selectedTeam.name : 'Todos los equipos'} · Horarios en{' '}
        {data.catalog.organization.timezone}. Los aplazados conservan su jornada
        original.
      </p>
      {!fixture.rounds.length && (
        <section className="panel">
          <EmptyState>Todavía no hay jornadas en esta selección.</EmptyState>
        </section>
      )}
      <div className="round-list">
        {fixture.rounds.map(({ round, matches, byes }) => {
          const finished = matches.filter(
            ({ match }) => match.status === 'finished',
          ).length;
          const content = (
            <>
              {view === 'resultados' && (
                <p className="round-outcome" role="status">
                  {finished
                    ? `${finished} de ${matches.length} ${matches.length === 1 ? 'partido disponible tiene' : 'partidos disponibles tienen'} resultado confirmado.`
                    : 'Sin resultados confirmados en esta selección de jornada.'}
                </p>
              )}
              <MatchList
                items={matches}
                participants={data.sports.participants}
                contextLabel={contextLabel}
                synthetic={data.catalog.organization.dataKind === 'synthetic'}
                full
                showRound={false}
              />
              {!!byes.length && (
                <div className="byes">
                  <h3>Descansos</h3>
                  {byes.map(({ bye, source, locator, observedAt }) => (
                    <div key={bye.id} className="bye">
                      <TeamIdentity
                        name={
                          data.sports.participants.find(
                            (p) => p.id === bye.participantId,
                          )?.name ?? 'Equipo pendiente'
                        }
                        synthetic={
                          data.catalog.organization.dataKind === 'synthetic'
                        }
                      />
                      <span>Descansa</span>
                      <details>
                        <summary>Procedencia del descanso</summary>
                        <p>
                          {source} · {locator} · Consulta:{' '}
                          {observedAt.toISOString()}
                        </p>
                      </details>
                    </div>
                  ))}
                </div>
              )}
            </>
          );
          const title = `${data.stage ? '' : `${phaseName(data, round.stageId)} · `}${round.label}`;
          return selection.jornada === 'todas' ? (
            <details
              className="panel season-round"
              key={round.id}
              open={!!selection.equipo}
            >
              <summary>
                {title}
                <span>
                  {matches.length}{' '}
                  {matches.length === 1 ? 'partido' : 'partidos'} ·{' '}
                  {byes.length} {byes.length === 1 ? 'descanso' : 'descansos'}
                </span>
                <Icon name="chevron" />
              </summary>
              {content}
            </details>
          ) : (
            <section className="panel" key={round.id}>
              <SectionHeading
                note={`${matches.length} ${matches.length === 1 ? 'partido' : 'partidos'} · ${byes.length} ${byes.length === 1 ? 'descanso' : 'descansos'}`}
              >
                {title}
              </SectionHeading>
              {content}
            </section>
          );
        })}
      </div>
    </div>
  );
}

function StandingsPage({
  data,
  base,
  selection,
}: {
  data: PortalData;
  base: string;
  selection: Selection;
}) {
  const tables = standingsScopes(data);
  const hasPublished = tables.some((t) => t.published);
  const active = selection.tabla ?? (hasPublished ? 'publicada' : 'calculada');
  return (
    <div className="full-sports-page">
      <div className="sports-toolbar">
        <h2>Clasificación completa</h2>
        <nav className="table-switch" aria-label="Fuente de clasificación">
          {(['publicada', 'calculada'] as const).map((source) => (
            <Link
              key={source}
              href={sportsHref(base, 'clasificacion', { tabla: source })}
              aria-current={active === source ? 'page' : undefined}
            >
              {source === 'publicada' ? 'Publicada' : 'Calculada'}
            </Link>
          ))}
        </nav>
      </div>
      {!tables.length && (
        <section className="panel">
          <EmptyState>
            No hay fases disponibles para consultar una clasificación.
          </EmptyState>
        </section>
      )}
      <div className="standings-list">
        {tables.map((table) => (
          <FullStandings
            key={`${table.scope.stageId}/${table.scope.groupId}`}
            table={table}
            data={data}
            source={
              selection.tabla ?? (table.published ? 'publicada' : 'calculada')
            }
            base={base}
          />
        ))}
      </div>
    </div>
  );
}

function FullStandings({
  table,
  data,
  source,
  base,
}: {
  table: StandingView;
  data: PortalData;
  source: 'publicada' | 'calculada';
  base: string;
}) {
  const { calculated, published, comparison } = table;
  const title = phaseName(data, table.scope.stageId, table.scope.groupId);
  const names = new Map(table.participants.map((p) => [p.id, p.name]));
  const rows = source === 'publicada' ? published?.rows : calculated?.rows;
  const kind =
    source === 'publicada' ? published?.sourceKind : calculated?.basedOn;
  const cutoff =
    source === 'publicada'
      ? published?.snapshot.throughRoundOrder
      : calculated?.throughRoundOrder;
  const comparable =
    !!comparison?.conclusive &&
    !!published?.snapshot.publishedAt &&
    !table.newerResults;
  const adjustments = data.sports.adjustments.filter(({ adjustment }) =>
    names.has(adjustment.participantId),
  );
  return (
    <section className="panel full-standings">
      <SectionHeading
        note={cutoff == null ? 'Corte desconocido' : `Hasta jornada ${cutoff}`}
      >
        {title}
      </SectionHeading>
      {table.stage.kind === 'knockout' ? (
        <EmptyState>{table.error}</EmptyState>
      ) : (
        <>
          <div className="standing-origin">
            <strong>
              {source === 'publicada'
                ? 'Clasificación publicada'
                : 'Clasificación calculada por la aplicación'}
            </strong>
            <span>
              {kind === 'synthetic'
                ? 'Datos sintéticos · demostración'
                : kind === 'official'
                  ? 'Datos oficiales'
                  : 'Sin fuente disponible'}
            </span>
          </div>
          {!rows && (
            <div className="empty-state">
              {source === 'publicada' ? (
                <>
                  No hay clasificación publicada para este ámbito.{' '}
                  <Link
                    href={sportsHref(base, 'clasificacion', {
                      tabla: 'calculada',
                    })}
                  >
                    Consultar la calculada
                  </Link>
                </>
              ) : (
                (table.error ??
                'No se dispone de información suficiente para calcular la clasificación.')
              )}
            </div>
          )}
          {source === 'calculada' && calculated?.provisional && (
            <div className="standings-notice" role="note">
              <strong>Clasificación provisional.</strong>{' '}
              {calculated.provisionalReasons
                .map((r) => reasons[r] ?? r)
                .join(' ')}
            </div>
          )}
          {source === 'calculada' &&
            calculated &&
            !table.matches.some(({ match }) => match.status === 'finished') && (
              <p className="standings-notice">
                Sin resultados confirmados. Los ceros son un cálculo sin
                partidos jugados, no resultados de los encuentros.
              </p>
            )}
          {published && calculated && (
            <div className="comparison-note" role="note">
              <p>
                {comparison
                  ? comparison.differences.length
                    ? `${comparison.differences.length} ${comparison.differences.length === 1 ? 'valor diferente' : 'valores diferentes'} entre publicación y cálculo.`
                    : 'No se detectan diferencias en los valores comparables.'
                  : 'Las clases de fuente no coinciden: no se mezclan datos oficiales y sintéticos.'}
              </p>
              {!comparable && (
                <p>
                  Comparación no concluyente.{' '}
                  {published.snapshot.publishedAt
                    ? table.newerResults
                      ? 'Hay resultados observados después de la publicación.'
                      : 'La cobertura o los criterios disponibles no permiten confirmar la comparación.'
                    : 'La fecha de publicación no está informada.'}{' '}
                  {comparison?.sameCutoff === false &&
                    'Los cortes son distintos o desconocidos.'}
                </p>
              )}
              {published.snapshot.publishedAt && (
                <p>
                  Publicada:{' '}
                  {published.snapshot.publishedAt.toISOString().slice(0, 10)}.
                </p>
              )}
              {comparison &&
                (comparison.differences.length > 0 ||
                  comparison.unknownFields.length > 0) && (
                  <details>
                    <summary>Consultar diferencias y cobertura</summary>
                    <ul>
                      {comparison.differences.map((d) => (
                        <li key={`${d.participantId}/${d.field}`}>
                          <strong>
                            {names.get(d.participantId) ??
                              'Equipo sin correspondencia'}{' '}
                            · {fieldLabels[d.field] ?? d.field}
                          </strong>
                          : Publicada {d.published ?? 'desconocido'} / Calculada{' '}
                          {d.calculated ?? 'desconocido'}.
                        </li>
                      ))}
                    </ul>
                    {comparison.unknownFields.length > 0 && (
                      <p>
                        {comparison.unknownFields.length} campos no comparables,
                        incluidos valores desconocidos o posiciones
                        provisionales.
                      </p>
                    )}
                  </details>
                )}
            </div>
          )}
          {rows && (
            <>
              <p className="table-scroll-hint">
                <Icon name="chevron" /> Desliza la tabla para consultar V, E, D
                y goles. Posición, equipo, PJ y puntos permanecen visibles.
              </p>
              <div
                className="full-table-region"
                role="region"
                aria-label={`Clasificación de ${title}; desplazamiento horizontal`}
                tabIndex={0}
              >
                <table className="full-table">
                  <caption className="sr-only">
                    {source === 'publicada'
                      ? 'Clasificación publicada'
                      : 'Clasificación calculada'}{' '}
                    de {title}. Guion: valor desconocido. Las posiciones
                    empatadas se conservan.
                  </caption>
                  <thead>
                    <tr>
                      {[
                        ['Pos.', 'Posición'],
                        ['Equipo', 'Equipo'],
                        ['PJ', 'Partidos jugados'],
                        ['V', 'Victorias'],
                        ['E', 'Empates'],
                        ['D', 'Derrotas'],
                        ['GF', 'Goles a favor'],
                        ['GC', 'Goles en contra'],
                        ['DG', 'Diferencia de goles'],
                        ['Pts', 'Puntos'],
                      ].map(([short, label]) => (
                        <th key={label} scope="col">
                          <abbr title={label}>{short}</abbr>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => (
                      <tr key={row.participantId}>
                        <td className="rank">{row.rank ?? '—'}</td>
                        <th scope="row">
                          <TeamIdentity
                            name={
                              names.get(row.participantId) ??
                              'Equipo sin correspondencia'
                            }
                            synthetic={kind === 'synthetic'}
                          />
                        </th>
                        <td>{row.played ?? '—'}</td>
                        <td>{row.won ?? '—'}</td>
                        <td>{row.drawn ?? '—'}</td>
                        <td>{row.lost ?? '—'}</td>
                        <td>{row.goalsFor ?? '—'}</td>
                        <td>{row.goalsAgainst ?? '—'}</td>
                        <td>{row.goalDifference ?? '—'}</td>
                        <td className="points">{row.points ?? '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {!rows.length && (
                <EmptyState>
                  No hay equipos registrados en este ámbito.
                </EmptyState>
              )}
            </>
          )}
          <details className="standing-rules">
            <summary>Puntuación, desempates y ajustes</summary>
            <p>
              Victoria {table.competition.winPoints} · Empate{' '}
              {table.competition.drawPoints} · Derrota{' '}
              {table.competition.lossPoints}.
            </p>
            <p>
              {table.competition.tieBreakers === null
                ? 'Desempates no informados. La calculada es provisional.'
                : `Desempates: ${table.competition.tieBreakers.map((r) => ruleLabels[r]).join(', ') || 'sin criterios adicionales'}.`}
            </p>
            {adjustments.map(({ adjustment, source, locator, observedAt }) => (
              <p key={adjustment.id}>
                {names.get(adjustment.participantId)}:{' '}
                {adjustment.points > 0 ? '+' : ''}
                {adjustment.points} puntos desde jornada{' '}
                {adjustment.effectiveRoundOrder}. {adjustment.reason} · {source}{' '}
                · {locator} · Consulta: {observedAt.toISOString()}.
              </p>
            ))}
            {!adjustments.length && (
              <p>No hay ajustes de puntos registrados en este ámbito.</p>
            )}
          </details>
          {published && (
            <details className="provenance">
              <summary>Procedencia de la publicación</summary>
              <p>
                {published.source} · {published.locator} · Consulta:{' '}
                {published.observedAt.toISOString()}. Fecha de publicación:{' '}
                {published.snapshot.publishedAt?.toISOString() ??
                  'no informada'}
                .
              </p>
            </details>
          )}
        </>
      )}
    </section>
  );
}
