type ArithmeticRow = {
  participantId: string;
  played: number | null;
  won: number | null;
  drawn: number | null;
  lost: number | null;
  goalsFor: number | null;
  goalsAgainst: number | null;
  goalDifference: number | null;
};

/** Presentation notices only: never changes a published value or recalculates a ranking. */
export function tableQuality(
  snapshot: {
    stageId: string;
    groupId: string | null;
    throughRoundOrder: number | null;
  },
  rows: ArithmeticRow[],
  matches: {
    stageId: string;
    groupId: string | null;
    status: string;
    roundOrder: number;
  }[],
) {
  const inconsistent = rows.flatMap((row) => {
    const reasons: string[] = [];
    if (
      row.goalsFor !== null &&
      row.goalsAgainst !== null &&
      row.goalDifference !== null &&
      row.goalsFor - row.goalsAgainst !== row.goalDifference
    )
      reasons.push(
        `GF ${row.goalsFor}, GC ${row.goalsAgainst}, DG ${row.goalDifference}: GF menos GC no coincide con DG.`,
      );
    if (
      row.played !== null &&
      row.won !== null &&
      row.drawn !== null &&
      row.lost !== null &&
      row.won + row.drawn + row.lost !== row.played
    )
      reasons.push(
        `PJ ${row.played}, V ${row.won}, E ${row.drawn}, D ${row.lost}: V más E más D no coincide con PJ.`,
      );
    return reasons.length
      ? [{ participantId: row.participantId, reasons }]
      : [];
  });
  const unfinished =
    snapshot.throughRoundOrder === null
      ? 0
      : matches.filter(
          (m) =>
            m.stageId === snapshot.stageId &&
            m.groupId === snapshot.groupId &&
            m.roundOrder <= snapshot.throughRoundOrder! &&
            (m.status === 'pending' || m.status === 'postponed'),
        ).length;
  return { inconsistent, unfinished };
}
