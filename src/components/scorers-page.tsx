import Link from 'next/link';
import type { PortalData } from '../db/portal';
import {
  scorerRows,
  scorerScopes,
  type ScorerRanking,
} from '../application/scorers-view';
import { sportsHref } from '../application/sports-view';
import { EmptyState, SectionHeading, TeamIdentity } from './sports';

export function ScorersPage({ data }: { data: PortalData }) {
  const scopes = scorerScopes(data);
  return (
    <div className="full-sports-page scorers-page">
      <div className="sports-toolbar">
        <h2>Goleadores</h2>
      </div>
      <p className="fixture-context">
        {data.season?.label} · {data.competition?.name}
      </p>
      <div className="standings-list">
        {!scopes.length && (
          <section className="panel">
            <EmptyState>
              No hay ámbitos con estadísticas individuales disponibles.
            </EmptyState>
          </section>
        )}
        {scopes.map(({ stage, group, title, record }) => (
          <section
            key={`${stage.id}/${group?.id}`}
            className="panel scorer-panel"
          >
            {scopes.length > 1 && <SectionHeading>{title}</SectionHeading>}
            {!record ? (
              <EmptyState>
                No hay un ranking de goleadores publicado para esta selección.
              </EmptyState>
            ) : (
              <ScorerTable record={record} data={data} />
            )}
          </section>
        ))}
      </div>
    </div>
  );
}

function ScorerTable({
  record,
  data,
  limit,
}: {
  record: ScorerRanking;
  data: PortalData;
  limit?: number;
}) {
  const ranked = scorerRows(record, {}, data.sports.participants);
  const rows = limit ? ranked.rows.slice(0, limit) : ranked.rows;
  if (!rows.length) {
    return <EmptyState>Esta publicación no contiene goleadores.</EmptyState>;
  }
  return (
    <table className={`scorer-table ${limit ? 'scorer-summary-table' : ''}`}>
      <thead>
        <tr>
          <th scope="col">Pos.</th>
          <th scope="col">Jugador</th>
          <th scope="col">Equipo</th>
          <th scope="col">Goles</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(({ row, position, sourceKind }) => (
          <tr key={row.id}>
            <td className="rank">{position ?? '—'}</td>
            <th scope="row">
              <span className="scorer-name">{row.displayName}</span>
              <span className="scorer-team-mobile">
                <TeamIdentity
                  name={
                    data.sports.participants.find(
                      (participant) => participant.id === row.participantId,
                    )?.name ?? 'Equipo no informado'
                  }
                  synthetic={sourceKind === 'synthetic' && !!row.participantId}
                />
              </span>
            </th>
            <td className="scorer-team-desktop">
              <TeamIdentity
                name={
                  data.sports.participants.find(
                    (participant) => participant.id === row.participantId,
                  )?.name ?? 'Equipo no informado'
                }
                synthetic={sourceKind === 'synthetic' && !!row.participantId}
              />
            </td>
            <td className="points">{row.goals}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function ScorersSummary({
  data,
  base,
}: {
  data: PortalData;
  base: string;
}) {
  const scope = scorerScopes(data)[0];
  if (!scope?.record?.rows.length) return null;
  return (
    <section className="panel scorer-summary">
      <SectionHeading>
        <Link href={sportsHref(base, 'goleadores')}>Goleadores</Link>
      </SectionHeading>
      <ScorerTable record={scope.record} data={data} limit={3} />
    </section>
  );
}
