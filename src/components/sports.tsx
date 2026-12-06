import type { ReactNode } from 'react';
import Link from 'next/link';
import type { SportsSummary } from '../db/sports';
import { TeamIdentity } from './team-identity';
import { Icon } from './icon';
import { tableQuality } from './table-quality';
export { TeamIdentity } from './team-identity';

export function SectionHeading({
  children,
  note,
}: {
  children: ReactNode;
  note?: string;
}) {
  return (
    <div className="section-heading">
      <h2>{children}</h2>
      {note && <span>{note}</span>}
    </div>
  );
}
export function EmptyState({ children }: { children: ReactNode }) {
  return <p className="empty-state">{children}</p>;
}
export function matchDate(date: string | null) {
  return date
    ? new Intl.DateTimeFormat('es', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        timeZone: 'UTC',
      }).format(new Date(`${date}T12:00:00Z`))
    : 'Fecha pendiente';
}
const statusNames = {
  pending: 'Programado',
  finished: 'Finalizado',
  postponed: 'Aplazado',
  cancelled: 'Cancelado',
};
export function MatchList({
  items,
  participants,
  contextLabel,
  synthetic = false,
  full = false,
  showRound = true,
}: {
  items: SportsSummary['matches'];
  participants: SportsSummary['participants'];
  contextLabel: (stageId: string, groupId: string | null) => string;
  synthetic?: boolean;
  full?: boolean;
  showRound?: boolean;
}) {
  if (!items.length)
    return <EmptyState>No hay encuentros en esta selección.</EmptyState>;
  const names = new Map(participants.map((p) => [p.id, p.name]));
  const grouped = new Map<string, typeof items>();
  for (const item of items) {
    const key = `${item.match.stageId}/${item.match.groupId}/${item.match.roundId}/${item.match.scheduledDate}`;
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key)!.push(item);
  }
  return (
    <div className="match-groups">
      {[...grouped].map(([key, games]) => (
        <div className="match-group" key={key}>
          <div className="match-group-heading">
            <span>
              {[
                contextLabel(games[0]!.match.stageId, games[0]!.match.groupId),
                showRound ? games[0]!.round : '',
              ]
                .filter(Boolean)
                .join(' · ')}
            </span>
            <span>{matchDate(games[0]!.match.scheduledDate)}</span>
          </div>
          <ul className="match-list">
            {games.map(({ match: m, pitch }) => {
              const home =
                names.get(m.homeParticipantId ?? '') ??
                m.homeSlot ??
                'Local pendiente';
              const away =
                names.get(m.awayParticipantId ?? '') ??
                m.awaySlot ??
                'Visitante pendiente';
              return (
                <li className={`match ${full ? 'match-full' : ''}`} key={m.id}>
                  <div className="match-body">
                    <div className="opponents">
                      <TeamIdentity
                        name={home}
                        synthetic={synthetic && !!m.homeParticipantId}
                      />
                      <TeamIdentity
                        name={away}
                        synthetic={synthetic && !!m.awayParticipantId}
                      />
                    </div>
                    <div
                      className={`score ${m.status}`}
                      aria-label={
                        m.status === 'finished'
                          ? `Resultado: ${home} ${m.homeGoals}, ${away} ${m.awayGoals}`
                          : 'Sin resultado'
                      }
                    >
                      <span>{m.homeGoals ?? '—'}</span>
                      <span>{m.awayGoals ?? '—'}</span>
                    </div>
                    <span className={`match-status ${m.status}`}>
                      <span className="sr-only">
                        {statusNames[m.status]} ·{' '}
                      </span>
                      {full ? (
                        <>
                          <span className="match-clock">
                            {m.scheduledTime?.slice(0, 5) ?? 'Sin hora'}
                          </span>
                          <small>{statusNames[m.status]}</small>
                        </>
                      ) : m.status === 'pending' ? (
                        (m.scheduledTime?.slice(0, 5) ?? 'Sin hora')
                      ) : m.status === 'finished' ? (
                        <>
                          <span aria-hidden="true">Fin</span>
                        </>
                      ) : (
                        statusNames[m.status]
                      )}
                    </span>
                    {full && (
                      <span className="match-pitch">
                        {pitch ?? 'Campo pendiente'}
                      </span>
                    )}
                  </div>
                  {m.leg && <p className="match-extra">Encuentro {m.leg}</p>}
                  {m.homePenalties !== null &&
                    m.homePenalties !== undefined && (
                      <p className="match-extra">
                        Penaltis: {home} {m.homePenalties} – {away}{' '}
                        {m.awayPenalties}
                      </p>
                    )}
                </li>
              );
            })}
          </ul>
          <details className="match-details">
            <summary>
              <Icon name="info" width="13" height="13" /> Detalles y procedencia{' '}
              <span className="sr-only">
                de {games[0]!.round} ·{' '}
                {contextLabel(games[0]!.match.stageId, games[0]!.match.groupId)}
              </span>
            </summary>
            <ul>
              {games.map((item) => (
                <li key={item.match.id}>
                  <strong>
                    {names.get(item.match.homeParticipantId ?? '') ??
                      item.match.homeSlot ??
                      'Local pendiente'}{' '}
                    ·{' '}
                    {names.get(item.match.awayParticipantId ?? '') ??
                      item.match.awaySlot ??
                      'Visitante pendiente'}
                  </strong>
                  <p>
                    {item.match.scheduledDate ?? 'Fecha pendiente'} ·{' '}
                    {item.match.scheduledTime?.slice(0, 5) ?? 'Hora pendiente'}{' '}
                    · {item.pitch ?? 'Campo pendiente'}. Zona:{' '}
                    {item.match.timezone}.
                  </p>
                  <p>
                    {item.sourceKind === 'synthetic'
                      ? 'Datos sintéticos'
                      : 'Datos oficiales'}
                    . Programación: {item.source} · {item.locator} · Consulta:{' '}
                    {item.observedAt.toISOString()}.
                  </p>
                  {item.match.status === 'finished' && (
                    <p>
                      Resultado{' '}
                      {item.resultKind === 'synthetic'
                        ? 'sintético'
                        : 'oficial'}
                      : {item.resultSource} · {item.resultLocator} · Consulta:{' '}
                      {item.resultObservedAt?.toISOString() ?? 'desconocida'}.
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </details>
        </div>
      ))}
    </div>
  );
}

export function StandingsSummary({
  record,
  participants,
  title,
  synthetic = false,
  matches = [],
  fullHref,
}: {
  record: SportsSummary['snapshots'][number];
  participants: SportsSummary['participants'];
  title: string;
  synthetic?: boolean;
  matches?: SportsSummary['matches'];
  fullHref?: string;
}) {
  const names = new Map(participants.map((p) => [p.id, p.name]));
  const quality = tableQuality(
    record.snapshot,
    record.rows,
    matches.map(({ match, roundOrder }) => ({ ...match, roundOrder })),
  );
  return (
    <section className="panel standings-panel">
      <SectionHeading
        note={
          record.snapshot.throughRoundOrder == null
            ? 'Corte pendiente'
            : `Jornada ${record.snapshot.throughRoundOrder}`
        }
      >
        {fullHref ? (
          <Link href={fullHref}>Clasificación</Link>
        ) : (
          'Clasificación'
        )}
      </SectionHeading>
      <div className="table-intro">
        <h3>{title}</h3>
        <span>
          Publicada ·{' '}
          {record.sourceKind === 'synthetic' ? 'demostración' : 'oficial'}
        </span>
      </div>
      {(quality.inconsistent.length > 0 || quality.unfinished > 0) && (
        <div className="table-notices" role="note">
          {quality.inconsistent.length > 0 && (
            <p>
              {quality.inconsistent.length}{' '}
              {quality.inconsistent.length === 1
                ? 'fila publicada necesita'
                : 'filas publicadas necesitan'}{' '}
              revisión. Se conservan sus valores.
            </p>
          )}
          {quality.unfinished > 0 && (
            <p>
              {quality.unfinished}{' '}
              {quality.unfinished === 1
                ? 'partido sin finalizar'
                : 'partidos sin finalizar'}{' '}
              en este corte.
            </p>
          )}
        </div>
      )}
      <table>
        <caption className="sr-only">
          Clasificación publicada de {title}. Guion: dato desconocido.
        </caption>
        <thead>
          <tr>
            <th scope="col">#</th>
            <th scope="col">Equipo</th>
            <th scope="col">
              <abbr title="Partidos jugados">PJ</abbr>
            </th>
            <th scope="col">
              <abbr title="Diferencia de goles">DG</abbr>
            </th>
            <th scope="col">
              <abbr title="Puntos">Pts</abbr>
            </th>
          </tr>
        </thead>
        <tbody>
          {record.rows.slice(0, 12).map((row) => (
            <tr key={row.id}>
              <td className="rank">{row.rank ?? '—'}</td>
              <th scope="row">
                <TeamIdentity
                  name={names.get(row.participantId) ?? 'Equipo pendiente'}
                  synthetic={synthetic}
                />
              </th>
              <td>{row.played ?? '—'}</td>
              <td>{row.goalDifference ?? '—'}</td>
              <td className="points">{row.points ?? '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {record.rows.length > 12 && (
        <p className="table-note">Primeros 12 equipos · vista resumida.</p>
      )}
      <details className="provenance">
        <summary>
          <Icon name="info" width="14" height="14" /> Sobre esta tabla
        </summary>
        {quality.inconsistent.length > 0 && (
          <ul>
            {quality.inconsistent.map((issue) => (
              <li key={issue.participantId}>
                {names.get(issue.participantId) ?? 'Equipo pendiente'}:{' '}
                {issue.reasons.join(' ')}
              </li>
            ))}
          </ul>
        )}
        <p>
          Valores publicados, sin recalcular. Pueden diferir de los resultados;
          la comparación detallada todavía no está disponible.
        </p>
        <p>
          {record.source} · {record.locator} · Consulta:{' '}
          {record.observedAt.toISOString()}
        </p>
      </details>
    </section>
  );
}
