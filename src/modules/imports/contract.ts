import { z } from 'zod';
import {
  dataKindSchema,
  matchStatusSchema,
  rulesSchema,
} from '../competitions/contracts';

const text = z
  .string()
  .min(1)
  .max(300)
  .refine((v) => v.trim().length > 0, 'Nonblank text required');
const key = z
  .string()
  .min(1)
  .max(200)
  .refine((v) => v === v.trim(), 'Keys cannot have surrounding whitespace');
const int = z.number().int().min(-2147483648).max(2147483647);
const count = int.nonnegative();
const order = int.positive();
const clearSchema = z.strictObject({ $clear: z.literal(true) });
const nullable = <T extends z.ZodType>(schema: T) =>
  z.union([schema, z.null(), clearSchema]);
export const referenceSchema = z.union([
  z.strictObject({ externalId: key }),
  z.strictObject({ internalId: z.uuid() }),
]);
const teamReference = z.union([
  referenceSchema,
  z.strictObject({ name: text }),
]);
export type Reference = z.infer<typeof teamReference>;
export const entityTypes = [
  'season',
  'competition',
  'division',
  'stage',
  'group',
  'team',
  'facility',
  'pitch',
  'entry',
  'participant',
  'round',
  'match',
  'bye',
  'adjustment',
  'ranking',
  'standing',
  'scorer',
] as const;
export type EntityType = (typeof entityTypes)[number];

const timezone = text.refine((value) => {
  try {
    new Intl.DateTimeFormat('en', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}, 'Unknown time zone');
const date = z.iso.date();
const time = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/);
const common = {
  externalId: key.optional(),
  targetId: z.uuid().optional(),
  competition: referenceSchema.optional(),
  locator: z.string().min(1).max(1000),
};
function record<T extends EntityType, S extends z.ZodRawShape>(
  type: T,
  shape: S,
) {
  return z.strictObject({
    type: z.literal(type),
    ...common,
    data: z.strictObject(shape).partial(),
  });
}
const recordSchema = z
  .discriminatedUnion('type', [
    record('season', {
      slug: key,
      label: text,
      startsOn: nullable(date),
      endsOn: nullable(date),
    }),
    record('competition', {
      season: referenceSchema,
      slug: key,
      name: text,
      winPoints: int,
      drawPoints: int,
      lossPoints: int,
      tieBreakers: nullable(rulesSchema.shape.tieBreakers.unwrap()),
    }),
    record('division', { slug: key, name: text, order: int }),
    record('stage', {
      division: nullable(referenceSchema),
      name: text,
      order: int,
      kind: z.enum(['round_robin', 'groups', 'knockout']),
    }),
    record('group', { stage: referenceSchema, name: text, order: int }),
    z.strictObject({
      type: z.literal('team'),
      ...common,
      lookupName: text.optional(),
      data: z.strictObject({ slug: key, name: text }).partial(),
    }),
    record('facility', { name: text }),
    record('pitch', { facility: referenceSchema, name: text }),
    record('entry', { team: teamReference }),
    record('participant', {
      stage: referenceSchema,
      entry: referenceSchema,
      group: nullable(referenceSchema),
    }),
    record('round', { stage: referenceSchema, label: text, order }),
    record('match', {
      stage: referenceSchema,
      group: nullable(referenceSchema),
      round: referenceSchema,
      home: nullable(referenceSchema),
      away: nullable(referenceSchema),
      homeSlot: nullable(text),
      awaySlot: nullable(text),
      scheduledDate: nullable(date),
      scheduledTime: nullable(time),
      timezone,
      dateRaw: nullable(text),
      pitch: nullable(referenceSchema),
      status: matchStatusSchema,
      result: nullable(z.strictObject({ homeGoals: count, awayGoals: count })),
    }),
    record('bye', {
      stage: referenceSchema,
      group: nullable(referenceSchema),
      round: referenceSchema,
      participant: referenceSchema,
    }),
    record('adjustment', {
      stage: referenceSchema,
      participant: referenceSchema,
      points: int,
      reason: text,
      effectiveRoundOrder: order,
    }),
    record('ranking', {
      stage: referenceSchema,
      group: nullable(referenceSchema),
      kind: z.enum(['standings', 'scorers']),
      throughRoundOrder: nullable(order),
      publishedAt: nullable(z.iso.datetime({ offset: true })),
    }),
    record('standing', {
      stage: referenceSchema,
      snapshot: referenceSchema,
      participant: referenceSchema,
      rank: nullable(order),
      played: nullable(count),
      won: nullable(count),
      drawn: nullable(count),
      lost: nullable(count),
      goalsFor: nullable(count),
      goalsAgainst: nullable(count),
      goalDifference: nullable(int),
      points: nullable(int),
    }),
    record('scorer', {
      stage: referenceSchema,
      snapshot: referenceSchema,
      participant: nullable(referenceSchema),
      displayName: text,
      sourcePlayerKey: nullable(key),
      rank: nullable(order),
      goals: count,
    }),
  ])
  .superRefine((r, ctx) => {
    if (!r.externalId && !r.targetId && !(r.type === 'team' && r.lookupName))
      ctx.addIssue({
        code: 'custom',
        message: 'An external key, explicit target or team lookup is required',
      });
  });

export const importSchema = z.strictObject({
  version: z.literal(1),
  organization: z.strictObject({
    slug: key,
    targetId: z.uuid().optional(),
    data: z
      .strictObject({
        name: text,
        timezone,
        locale: text,
        dataKind: dataKindSchema,
        branding: nullable(
          z.strictObject({
            primaryColor: text.optional(),
            logoUrl: z.url().optional(),
          }),
        ),
      })
      .partial()
      .default({}),
  }),
  source: z.strictObject({
    key,
    targetId: z.uuid().optional(),
    name: text,
    adapter: text,
    adapterVersion: text.optional(),
    uri: z.string().min(1).max(2000),
    dataKind: dataKindSchema,
    permission: z.enum(['synthetic', 'pending', 'authorized']),
    authorizationReference: text.optional(),
  }),
  observedAt: z.iso.datetime({ offset: true }),
  records: z.array(recordSchema).max(5000).default([]),
  aliases: z
    .array(
      z.strictObject({
        competition: referenceSchema,
        name: text,
        team: referenceSchema,
        locator: z.string().min(1).max(1000),
      }),
    )
    .max(1000)
    .default([]),
});
export type ImportFile = z.infer<typeof importSchema>;
export type ImportRecord = ImportFile['records'][number];
export function isClear(value: unknown): value is { $clear: true } {
  return (
    value !== null &&
    typeof value === 'object' &&
    '$clear' in value &&
    value.$clear === true
  );
}
/** Unicode normalization, case and whitespace only; no fuzzy matching or accent removal. */
export function normalizeTeamName(value: string) {
  return value.normalize('NFKC').trim().replace(/\s+/gu, ' ').toLowerCase();
}
