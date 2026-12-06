import type { PortalData } from '../db/portal';
import type { SportsSummary } from '../db/sports';
import type { Selection } from './sports-view';

export type ScorerRanking = SportsSummary['scorers'][number];
export const searchName = (name: string) =>
  name.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('es');

/** A snapshot is a publication, not a player register. Never merge rows by name or source key. */
export function scorerRows(
  record: ScorerRanking,
  selection: Selection,
  participants: SportsSummary['participants'],
) {
  const order =
    selection.orden ??
    (record.rows.some(({ row }) => row.rank !== null) ? 'publicado' : 'goles');
  const ranked = record.rows
    .map((item) => ({
      ...item,
      position:
        order === 'publicado'
          ? item.row.rank
          : 1 +
            record.rows.filter((other) => other.row.goals > item.row.goals)
              .length,
    }))
    .sort(
      (a, b) =>
        (a.position ?? Infinity) - (b.position ?? Infinity) ||
        b.row.goals - a.row.goals ||
        a.row.id.localeCompare(b.row.id),
    );
  const teamParticipants = new Set(
    participants.filter((p) => p.teamId === selection.equipo).map((p) => p.id),
  );
  const query = searchName(selection.buscar ?? '');
  return {
    order,
    total: ranked.length,
    rows: ranked.filter(
      ({ row }) =>
        (!selection.equipo || teamParticipants.has(row.participantId ?? '')) &&
        (!query || searchName(row.displayName).includes(query)),
    ),
  };
}

export function scorerScopes(data: PortalData) {
  const stages = data.stage
    ? [data.stage]
    : data.stages.filter((s) => s.competitionId === data.competition?.id);
  return stages.flatMap((stage) => {
    const groups = data.group
      ? [data.group]
      : data.groups.filter((g) => g.stageId === stage.id);
    return (groups.length ? groups : [null]).map((group) => ({
      stage,
      group,
      title: [
        data.divisions.find((d) => d.id === stage.divisionId)?.name ??
          stage.name,
        group?.name,
      ]
        .filter(Boolean)
        .join(' · '),
      record: data.sports.scorers.find(
        ({ snapshot }) =>
          snapshot.stageId === stage.id &&
          snapshot.groupId === (group?.id ?? null),
      ),
    }));
  });
}
