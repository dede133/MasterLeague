/** Read-only audit of the actual imported demonstration, not the generator's arrays. */
import assert from 'node:assert/strict';
import { and, eq } from 'drizzle-orm';
import { createDatabase } from '../src/db/client';
import { getOrganizationCatalog } from '../src/db/catalog';
import { getSportsSummary } from '../src/db/sports';
import * as s from '../src/db/schema';
import { calculateStandings } from '../src/modules/standings/calculate';

const { db, pool } = createDatabase(process.env.DATABASE_URL!);
try {
  const catalog = (await getOrganizationCatalog(db, 'liga-del-parque'))!;
  assert(catalog, 'Import the demonstration first');
  const league = catalog.competitions.find((c) => c.slug === 'liga')!;
  const scoped = (await getOrganizationCatalog(
    db,
    catalog.organization.slug,
    catalog.selectedSeason!.id,
    league.id,
  ))!;
  const division = scoped.divisions.find((d) => d.slug === 'segunda')!;
  const stage = scoped.stages.find((p) => p.divisionId === division.id)!;
  const organizationId = catalog.organization.id;
  const whereStage = and(
    eq(s.rounds.organizationId, organizationId),
    eq(s.rounds.stageId, stage.id),
  );
  const [rounds, byes, participants, sports] = await Promise.all([
    db.select().from(s.rounds).where(whereStage),
    db
      .select()
      .from(s.byes)
      .where(
        and(
          eq(s.byes.organizationId, organizationId),
          eq(s.byes.stageId, stage.id),
        ),
      ),
    db
      .select({
        id: s.stageEntries.id,
        organizationId: s.stageEntries.organizationId,
        competitionId: s.stageEntries.competitionId,
        stageId: s.stageEntries.stageId,
        groupId: s.stageEntries.groupId,
        teamId: s.entries.teamId,
      })
      .from(s.stageEntries)
      .innerJoin(
        s.entries,
        and(
          eq(s.stageEntries.entryId, s.entries.id),
          eq(s.entries.organizationId, organizationId),
        ),
      )
      .where(
        and(
          eq(s.stageEntries.organizationId, organizationId),
          eq(s.stageEntries.stageId, stage.id),
        ),
      ),
    getSportsSummary(db, organizationId, [stage.id]),
  ]);
  const matches = sports.matches.map(({ match }) => match);
  assert.equal(participants.length, 11);
  assert.equal(rounds.length, 22);
  assert.equal(matches.length, 110);
  assert.equal(byes.length, 22);
  const pairs = new Set(
    matches.map((m) => `${m.homeParticipantId}/${m.awayParticipantId}`),
  );
  assert.equal(pairs.size, 110);
  for (const match of matches)
    assert(pairs.has(`${match.awayParticipantId}/${match.homeParticipantId}`));
  for (const round of rounds) {
    const games = matches.filter((m) => m.roundId === round.id),
      rests = byes.filter((b) => b.roundId === round.id);
    assert.equal(games.length, 5);
    assert.equal(rests.length, 1);
    assert.equal(
      new Set([
        ...games.flatMap((m) => [m.homeParticipantId, m.awayParticipantId]),
        rests[0]!.participantId,
      ]).size,
      11,
    );
  }
  for (const participant of participants) {
    assert.equal(
      matches.filter(
        (m) =>
          m.homeParticipantId === participant.id ||
          m.awayParticipantId === participant.id,
      ).length,
      20,
    );
    assert.equal(
      byes.filter((b) => b.participantId === participant.id).length,
      2,
    );
  }
  const table = sports.snapshots[0]!;
  const calculated = calculateStandings({
    scope: {
      organizationId,
      competitionId: league.id,
      stageId: stage.id,
      groupId: null,
    },
    dataKind: 'synthetic',
    rules: {
      points: {
        win: league.winPoints,
        draw: league.drawPoints,
        loss: league.lossPoints,
      },
      tieBreakers: league.tieBreakers,
    },
    throughRoundOrder: table.snapshot.throughRoundOrder,
    participants,
    rounds: rounds.map(({ id, order }) => ({
      id,
      order,
      organizationId,
      competitionId: league.id,
      stageId: stage.id,
    })),
    matches: matches.map(
      ({
        id,
        roundId,
        homeParticipantId,
        awayParticipantId,
        status,
        homeGoals,
        awayGoals,
      }) => ({
        id,
        roundId,
        homeParticipantId,
        awayParticipantId,
        status,
        homeGoals,
        awayGoals,
        organizationId,
        competitionId: league.id,
        stageId: stage.id,
        groupId: null,
      }),
    ),
    byes: byes.map(({ id, roundId, participantId }) => ({
      id,
      roundId,
      participantId,
      organizationId,
      competitionId: league.id,
      stageId: stage.id,
      groupId: null,
    })),
    adjustments: [],
  });
  const scorers = await db
    .select({
      participant: s.scorerRows.participantId,
      goals: s.scorerRows.goals,
    })
    .from(s.scorerRows)
    .where(
      and(
        eq(s.scorerRows.organizationId, organizationId),
        eq(s.scorerRows.stageId, stage.id),
      ),
    );
  const fields = [
    'rank',
    'played',
    'won',
    'drawn',
    'lost',
    'goalsFor',
    'goalsAgainst',
    'goalDifference',
    'points',
  ] as const;
  assert.equal(table.rows.length, 11);
  for (const row of calculated.rows) {
    const published = table.rows.find(
      (p) => p.participantId === row.participantId,
    )!;
    for (const field of fields)
      assert.equal(
        published[field],
        row[field],
        `${field}: ${row.participantId}`,
      );
    assert.equal(
      scorers
        .filter((p) => p.participant === row.participantId)
        .reduce((sum, p) => sum + p.goals, 0),
      row.goalsFor,
    );
  }
  console.log(
    JSON.stringify(
      {
        organization: catalog.organization.slug,
        season: catalog.selectedSeason!.label,
        division: division.name,
        dataKind: 'synthetic',
        teams: participants.length,
        rounds: rounds.length,
        matches: matches.length,
        byes: byes.length,
        finished: matches.filter((m) => m.status === 'finished').length,
        pending: matches.filter((m) => m.status === 'pending').length,
        postponed: matches.filter((m) => m.status === 'postponed').length,
        unknownDates: matches.filter((m) => !m.scheduledDate).length,
        unknownTimes: matches.filter((m) => !m.scheduledTime).length,
        unknownPitches: matches.filter((m) => !m.pitchId).length,
        goals: calculated.rows.reduce((sum, r) => sum + r.goalsFor, 0),
        scorerRows: scorers.length,
        directedPairsUnique: true,
        returnLegComplete: true,
        byesCorrect: true,
        publishedMatchesCalculation: true,
        scorerTotalsMatch: true,
        provisional: calculated.provisional,
        provisionalReasons: calculated.provisionalReasons,
      },
      null,
      2,
    ),
  );
} finally {
  await pool.end();
}
