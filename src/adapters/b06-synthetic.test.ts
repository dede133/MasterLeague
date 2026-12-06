import { describe, expect, it } from 'vitest';
import { createB06Demo } from './b06-synthetic';
import { createPlan } from '../modules/imports/plan';
import { emptyRows } from '../modules/imports/state';
import { importSchema, publicLinkSchema } from '../modules/imports/contract';

const empty = () => ({
  organization: undefined,
  sources: [],
  identities: [],
  aliases: [],
  runs: [],
  rows: emptyRows(),
});
describe('B06 merged contract', () => {
  it('is deterministic, includes original B05 and has no blocking sporting discrepancies', () => {
    expect(createB06Demo()).toEqual(createB06Demo());
    const plan = createPlan(createB06Demo(), empty());
    expect(plan.report.errors).toEqual([]);
    expect(plan.report.discrepancies.flatMap((d) => d.differences)).toEqual([]);
    expect(plan.state.rows.tie.size).toBe(7);
    expect(plan.state.rows.document.size).toBe(4);
    expect(plan.state.rows.adjustment.size).toBe(0);
  });
  it('rejects invalid legs, unresolved qualifier identities and incomplete penalties', () => {
    const file = createB06Demo();
    const invalid = importSchema.parse({
      ...file,
      records: file.records.map((r) =>
        r.type === 'match' && r.externalId === 'qfa-vuelta'
          ? { ...r, data: { ...r.data, leg: 1 } }
          : r,
      ),
    });
    expect(
      createPlan(invalid, empty()).report.errors.map((e) => e.code),
    ).toContain('tie-leg-duplicate');
    const penalties = importSchema.parse({
      ...file,
      records: file.records.map((r) =>
        r.type === 'match' && r.externalId === 'qfb'
          ? { ...r, data: { ...r.data, awayPenalties: null } }
          : r,
      ),
    });
    expect(
      createPlan(penalties, empty()).report.errors.map((e) => e.code),
    ).toContain('invalid-penalties');
    const winner = importSchema.parse({
      ...file,
      records: file.records.map((r) =>
        r.type === 'tie' && r.externalId === 'qf-a'
          ? { ...r, data: { ...r.data, winner: { externalId: 'ko-8' } } }
          : r,
      ),
    });
    expect(
      createPlan(winner, empty()).report.errors.map((e) => e.code),
    ).toContain('tie-winner');
  });
  it('rejects unsafe document protocols, protocol-relative paths and missing identities', () => {
    for (const value of [
      'javascript:alert(1)',
      'data:text/html,test',
      '//evil.example/test',
      '/private/doc.pdf',
    ])
      expect(publicLinkSchema.safeParse(value).success).toBe(false);
    for (const value of [
      'https://example.org/rules',
      '/examples/competicion.html',
    ])
      expect(publicLinkSchema.safeParse(value).success).toBe(true);
  });
  it('does not infer qualifiers from a completed score or sanctions from documents', () => {
    const file = createB06Demo();
    const noWinner = importSchema.parse({
      ...file,
      records: file.records.map((r) =>
        r.type === 'tie' ? { ...r, data: { ...r.data, winner: null } } : r,
      ),
    });
    const plan = createPlan(noWinner, empty());
    expect(plan.report.errors).toEqual([]);
    expect(
      [...plan.state.rows.tie.values()].every(
        (t) => t.winnerParticipantId === null,
      ),
    ).toBe(true);
    expect(plan.state.rows.sanction.size).toBe(3);
    expect(plan.state.rows.adjustment.size).toBe(0);
  });
});
