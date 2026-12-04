import { expect, it } from 'vitest';
import { tableQuality } from './table-quality';
const snapshot = { stageId: 'stage', groupId: null, throughRoundOrder: 9 };
const row = {
  participantId: 'p',
  played: 1,
  won: 0,
  drawn: 1,
  lost: 0,
  goalsFor: 1,
  goalsAgainst: 0,
  goalDifference: 0,
};
it('flags the actual arithmetic inconsistency without changing published values or deciding which value is correct', () => {
  const original = { ...row };
  const notice = tableQuality(snapshot, [row], []);
  expect(notice.inconsistent).toHaveLength(1);
  expect(notice.inconsistent[0]!.reasons).toContain(
    'GF 1, GC 0, DG 0: GF menos GC no coincide con DG.',
  );
  expect(row).toEqual(original);
});
it('counts only unfinished matches of exactly the snapshot scope and cutoff', () => {
  const match = {
    stageId: 'stage',
    groupId: null,
    status: 'postponed',
    roundOrder: 8,
  };
  expect(
    tableQuality(
      snapshot,
      [],
      [
        match,
        { ...match, status: 'pending' },
        { ...match, stageId: 'other' },
        { ...match, groupId: 'other' },
        { ...match, roundOrder: 10 },
        { ...match, status: 'cancelled' },
      ],
    ).unfinished,
  ).toBe(2);
});
it('does not turn unknown counts or an unknown cutoff into zero-valued sports facts', () => {
  expect(
    tableQuality(
      { ...snapshot, throughRoundOrder: null },
      [{ ...row, goalsFor: null }],
      [{ stageId: 'stage', groupId: null, status: 'pending', roundOrder: 1 }],
    ),
  ).toEqual({ inconsistent: [], unfinished: 0 });
});
