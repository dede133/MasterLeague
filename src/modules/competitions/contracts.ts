import { z } from 'zod';

const id = z.string().min(1);
export const dataKindSchema = z.enum(['official', 'synthetic']);
export const pointsSchema = z
  .strictObject({
    win: z.number().int().nullable(),
    draw: z.number().int().nullable(),
    loss: z.number().int().nullable(),
  })
  .superRefine((points, ctx) => {
    const known = [points.win, points.draw, points.loss].filter(
      (value) => value !== null,
    ).length;
    if (known !== 0 && known !== 3)
      ctx.addIssue({
        code: 'custom',
        message: 'Scoring rules must be fully known or entirely unknown',
      });
  });
export const tieBreakerSchema = z.enum([
  'goalDifference',
  'goalsFor',
  'goalsAgainst',
  'wins',
]);
export const rulesSchema = z.strictObject({
  points: pointsSchema,
  tieBreakers: z
    .array(tieBreakerSchema)
    .refine((v) => new Set(v).size === v.length, 'Repeated tie breaker')
    .nullable(),
});
export const scopeSchema = z.strictObject({
  organizationId: id,
  competitionId: id,
  stageId: id,
  groupId: id.nullable(),
});
const stageScope = scopeSchema.omit({ groupId: true });
export const participantSchema = scopeSchema.extend({ id, teamId: id });
export const roundSchema = stageScope.extend({
  id,
  order: z.number().int().positive(),
});
export const matchStatusSchema = z.enum([
  'pending',
  'finished',
  'postponed',
  'cancelled',
]);
export const matchSchema = scopeSchema
  .extend({
    id,
    roundId: id,
    tieId: id.nullable().optional(),
    leg: z.number().int().positive().nullable().optional(),
    homeParticipantId: id.nullable(),
    awayParticipantId: id.nullable(),
    status: matchStatusSchema,
    homeGoals: z.number().int().nonnegative().nullable(),
    awayGoals: z.number().int().nonnegative().nullable(),
  })
  .superRefine((m, ctx) => {
    if ((m.tieId == null) !== (m.leg == null))
      ctx.addIssue({
        code: 'custom',
        message: 'Tie and leg must be provided together',
      });
    if (m.status === 'finished') {
      if (
        m.homeGoals === null ||
        m.awayGoals === null ||
        m.homeParticipantId === null ||
        m.awayParticipantId === null
      ) {
        ctx.addIssue({
          code: 'custom',
          message:
            'A finished match requires both participants and both scores',
        });
      }
    } else if (m.homeGoals !== null || m.awayGoals !== null) {
      ctx.addIssue({
        code: 'custom',
        message: 'Only finished matches can have a confirmed result',
      });
    }
    if (
      m.homeParticipantId !== null &&
      m.homeParticipantId === m.awayParticipantId
    ) {
      ctx.addIssue({
        code: 'custom',
        message: 'A participant cannot play itself',
      });
    }
  });
export const byeSchema = scopeSchema.extend({
  id,
  roundId: id,
  participantId: id,
});
export const adjustmentSchema = scopeSchema.extend({
  id,
  participantId: id,
  points: z.number().int(),
  reason: z.string().min(1),
  evidenceId: id,
  effectiveRoundOrder: z.number().int().positive(),
});
export const competitionInputSchema = z.strictObject({
  scope: scopeSchema,
  dataKind: dataKindSchema,
  rules: rulesSchema,
  throughRoundOrder: z.number().int().positive().nullable(),
  participants: z.array(participantSchema),
  rounds: z.array(roundSchema),
  matches: z.array(matchSchema),
  byes: z.array(byeSchema),
  adjustments: z.array(adjustmentSchema),
});

export type Scope = z.infer<typeof scopeSchema>;
export type Rules = z.infer<typeof rulesSchema>;
export type CompetitionInput = z.infer<typeof competitionInputSchema>;
export type Match = z.infer<typeof matchSchema>;

export function sameScope(a: Scope, b: Scope): boolean {
  return (
    a.organizationId === b.organizationId &&
    a.competitionId === b.competitionId &&
    a.stageId === b.stageId &&
    a.groupId === b.groupId
  );
}
