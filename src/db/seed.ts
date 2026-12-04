import type { Database } from './client';
import * as s from './schema';
import { createFixtures, fixtureCompetition, type Fixtures } from './fixtures';
import { auditCompetition } from '../modules/competitions/audit';

/** Non-destructive fixture insertion. Never truncates or updates user records. */
export async function seedDatabase(
  db: Database,
  f: Fixtures = createFixtures(),
) {
  for (const stage of f.stages) {
    const groups = f.groups.filter((g) => g.stageId === stage.id);
    for (const groupId of groups.length ? groups.map((g) => g.id) : [null]) {
      const errors = auditCompetition(
        fixtureCompetition(f, stage.id, groupId),
      ).filter((i) => i.severity === 'error');
      if (errors.length)
        throw new Error(
          `Invalid synthetic fixtures: ${errors.map((e) => e.code).join(', ')}`,
        );
    }
  }
  await db.transaction(async (tx) => {
    await tx
      .insert(s.organizations)
      .values(f.organizations)
      .onConflictDoNothing();
    await tx.insert(s.seasons).values(f.seasons).onConflictDoNothing();
    await tx
      .insert(s.competitions)
      .values(f.competitions)
      .onConflictDoNothing();
    await tx.insert(s.divisions).values(f.divisions).onConflictDoNothing();
    await tx.insert(s.stages).values(f.stages).onConflictDoNothing();
    await tx.insert(s.groups).values(f.groups).onConflictDoNothing();
    await tx.insert(s.teams).values(f.teams).onConflictDoNothing();
    await tx.insert(s.entries).values(f.entries).onConflictDoNothing();
    await tx
      .insert(s.stageEntries)
      .values(f.stageEntries)
      .onConflictDoNothing();
    await tx.insert(s.facilities).values(f.facilities).onConflictDoNothing();
    await tx.insert(s.pitches).values(f.pitches).onConflictDoNothing();
    await tx.insert(s.sources).values(f.sources).onConflictDoNothing();
    await tx.insert(s.importRuns).values(f.importRuns).onConflictDoNothing();
    await tx.insert(s.evidence).values(f.evidence).onConflictDoNothing();
    await tx.insert(s.rounds).values(f.rounds).onConflictDoNothing();
    await tx.insert(s.matches).values(f.matches).onConflictDoNothing();
    await tx.insert(s.byes).values(f.byes).onConflictDoNothing();
    await tx
      .insert(s.pointAdjustments)
      .values(f.pointAdjustments)
      .onConflictDoNothing();
    await tx
      .insert(s.rankingSnapshots)
      .values(f.rankingSnapshots)
      .onConflictDoNothing();
    await tx
      .insert(s.standingRows)
      .values(f.standingRows)
      .onConflictDoNothing();
    await tx.insert(s.scorerRows).values(f.scorerRows).onConflictDoNothing();
  });
  return f;
}
