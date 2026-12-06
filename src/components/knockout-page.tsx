import type { PortalData } from '../db/portal';
import { EmptyState, MatchList, SectionHeading } from './sports';
import { Provenance } from './publications-page';

/** Rounds and ties come from configuration; results never infer advancement. */
export function KnockoutPage({ data }: { data: PortalData }) {
  const stages = data.stages.filter(
    (s) =>
      s.kind === 'knockout' &&
      s.competitionId === data.competition?.id &&
      (!data.stage || s.id === data.stage.id),
  );
  const participants = new Map(
    data.sports.participants.map((p) => [p.id, p.name]),
  );
  if (!stages.length)
    return (
      <EmptyState>Esta selección no tiene fases eliminatorias.</EmptyState>
    );
  return (
    <div className="full-sports-page">
      <h2>Cruces y eliminatorias</h2>
      <p>
        Clasificados según publicación. Un marcador por sí solo no confirma el
        pase.
      </p>
      {stages.map((stage) => (
        <section key={stage.id}>
          <h3>{stage.name}</h3>
          <div
            className="knockout-rounds"
            role="region"
            aria-label={`Rondas de ${stage.name}`}
            tabIndex={0}
          >
            {data.sports.rounds
              .filter((r) => r.stageId === stage.id)
              .map((round) => {
                const ties = data.publications.ties
                  .filter(
                    (t) => t.stageId === stage.id && t.roundId === round.id,
                  )
                  .sort(
                    (a, b) => a.order - b.order || a.id.localeCompare(b.id),
                  );
                const games = data.sports.matches.filter(
                  ({ match }) => match.roundId === round.id,
                );
                const unassigned = games.filter(({ match }) => !match.tieId);
                return (
                  <section
                    className="panel knockout-round"
                    key={round.id}
                    aria-label={round.label}
                  >
                    <SectionHeading>{round.label}</SectionHeading>
                    {!games.length && !ties.length && (
                      <EmptyState>No hay cruces publicados.</EmptyState>
                    )}
                    {ties.map((tie) => (
                      <div className="knockout-tie" key={tie.id}>
                        <h4>{tie.label}</h4>
                        <p>
                          {tie.expectedMatches === 1
                            ? 'Partido único'
                            : `${tie.expectedMatches} encuentros`}{' '}
                          · Clasificado:{' '}
                          {participants.get(tie.winnerParticipantId ?? '') ??
                            'Pendiente de confirmar'}
                        </p>
                        <MatchList
                          items={games
                            .filter(({ match }) => match.tieId === tie.id)
                            .sort(
                              (a, b) => (a.match.leg ?? 0) - (b.match.leg ?? 0),
                            )}
                          participants={data.sports.participants}
                          contextLabel={() => ''}
                          synthetic={
                            data.catalog.organization.dataKind === 'synthetic'
                          }
                          full
                          showRound={false}
                        />
                        {games.filter(({ match }) => match.tieId === tie.id)
                          .length < tie.expectedMatches && (
                          <p>Calendario de la eliminatoria incompleto.</p>
                        )}
                        <Provenance value={tie.provenance} />
                      </div>
                    ))}
                    {!!unassigned.length && (
                      <MatchList
                        items={unassigned}
                        participants={data.sports.participants}
                        contextLabel={() => ''}
                        full
                        synthetic={
                          data.catalog.organization.dataKind === 'synthetic'
                        }
                      />
                    )}
                  </section>
                );
              })}
          </div>
        </section>
      ))}
    </div>
  );
}
