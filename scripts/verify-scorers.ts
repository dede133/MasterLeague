/** Read-only audit of imported representative scorer publications. */
import assert from 'node:assert/strict';
import { createDatabase } from '../src/db/client';
import { loadPortal } from '../src/db/portal';
import { scorerRows, scorerScopes } from '../src/application/scorers-view';
import { sportsHref } from '../src/application/sports-view';

const { db, pool } = createDatabase(process.env.DATABASE_URL!);
try {
  const home = (await loadPortal('liga-del-parque', ['2026-27', 'liga'], db))!;
  assert(home);
  const report = [];
  for (const division of home.divisions.filter(
    (d) => d.competitionId === home.competition!.id,
  )) {
    const stage = home.stages.find((s) => s.divisionId === division.id)!;
    const data = (await loadPortal(
      'liga-del-parque',
      ['2026-27', 'liga', stage.id],
      db,
    ))!;
    const ranking = scorerScopes(data)[0]!.record!;
    assert(ranking);
    const ordered = scorerRows(ranking, {}, data.sports.participants);
    for (const participant of data.sports.participants) {
      const attributed = ranking.rows
        .filter(({ row }) => row.participantId === participant.id)
        .reduce((sum, { row }) => sum + row.goals, 0);
      const collective = data.sports.snapshots[0]!.rows.find(
        (r) => r.participantId === participant.id,
      )!.goalsFor!;
      assert(
        attributed <= collective,
        `Attributed goals exceed known collective goals: ${participant.name}`,
      );
    }
    for (const { row, position } of ordered.rows) {
      const participant = data.sports.participants.find(
        (p) => p.id === row.participantId,
      );
      if (!participant) continue;
      const filtered = scorerRows(
        ranking,
        { equipo: participant.teamId, buscar: row.displayName },
        data.sports.participants,
      );
      assert.equal(
        filtered.rows.find((r) => r.row.id === row.id)!.position,
        position,
      );
    }
    const base = `/o/liga-del-parque/2026-27/liga/${stage.id}`;
    report.push({
      division: division.name,
      scope: stage.id,
      url: sportsHref(base, 'goleadores'),
      publications: data.sports.scorers.length,
      publishedRows: ranking.rows.length,
      representedTeams: new Set(
        ranking.rows.map(({ row }) => row.participantId),
      ).size,
      teams: data.sports.participants.length,
      unknownPositions: ranking.rows.filter(({ row }) => row.rank === null)
        .length,
      totalAttributedGoals: ranking.rows.reduce(
        (sum, { row }) => sum + row.goals,
        0,
      ),
      publishedAt: ranking.snapshot.publishedAt,
      sourceKind: ranking.sourceKind,
      teamTotalsCoherent: true,
      positionsPreservedAfterFiltering: true,
    });
  }
  console.log(
    JSON.stringify(
      {
        organization: 'liga-del-parque',
        dataKind: 'synthetic',
        divisions: report,
      },
      null,
      2,
    ),
  );
} finally {
  await pool.end();
}
