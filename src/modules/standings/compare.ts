import { z } from 'zod';
import {
  dataKindSchema,
  sameScope,
  scopeSchema,
} from '../competitions/contracts';
import type { CalculatedStandings } from './calculate';

const count = z.number().int().nonnegative().nullable();
export const publishedRowSchema = z.strictObject({
  participantId: z.string().min(1),
  rank: z.number().int().positive().nullable(),
  played: count,
  won: count,
  drawn: count,
  lost: count,
  goalsFor: count,
  goalsAgainst: count,
  goalDifference: z.number().int().nullable(),
  points: z.number().int().nullable(),
});
export const publishedStandingsSchema = z.strictObject({
  kind: z.literal('published'),
  dataKind: dataKindSchema,
  scope: scopeSchema,
  throughRoundOrder: z.number().int().positive().nullable(),
  rows: z.array(publishedRowSchema),
});
export type PublishedStandings = z.infer<typeof publishedStandingsSchema>;
export type Difference = {
  participantId: string;
  field: string;
  published: number | null;
  calculated: number | null;
};

/** Differences are evidence to review, never instructions to overwrite the source. */
export function compareStandings(
  calculated: CalculatedStandings,
  input: PublishedStandings,
) {
  const published = publishedStandingsSchema.parse(input);
  if (!sameScope(calculated.scope, published.scope))
    throw new Error('Cannot compare standings from different scopes');
  if (calculated.basedOn !== published.dataKind)
    throw new Error('Cannot mix synthetic and official data');
  const ids = published.rows.map((r) => r.participantId);
  if (ids.length !== new Set(ids).size)
    throw new Error('Duplicate published participant');
  const sameCutoff =
    calculated.throughRoundOrder !== null &&
    published.throughRoundOrder === calculated.throughRoundOrder;
  const differences: Difference[] = [];
  const unknownFields: { participantId: string; field: string }[] = [];
  const computed = new Map(calculated.rows.map((r) => [r.participantId, r]));
  const reported = new Map(published.rows.map((r) => [r.participantId, r]));
  const fields = [
    'played',
    'won',
    'drawn',
    'lost',
    'goalsFor',
    'goalsAgainst',
    'goalDifference',
    'points',
    'rank',
  ] as const;
  for (const id of new Set([...computed.keys(), ...reported.keys()])) {
    const a = computed.get(id);
    const b = reported.get(id);
    if (!a || !b) {
      differences.push({
        participantId: id,
        field: 'presence',
        published: b ? 1 : null,
        calculated: a ? 1 : null,
      });
      continue;
    }
    for (const field of fields) {
      if (b[field] === null || (field === 'rank' && calculated.provisional)) {
        unknownFields.push({ participantId: id, field });
        continue;
      }
      if (a[field] !== b[field])
        differences.push({
          participantId: id,
          field,
          published: b[field],
          calculated: a[field],
        });
    }
  }
  return {
    sameCutoff,
    conclusive:
      sameCutoff && !calculated.provisional && unknownFields.length === 0,
    differences,
    unknownFields,
  };
}
