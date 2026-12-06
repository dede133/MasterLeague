import { z } from 'zod';
import {
  entityTypes,
  importSchema,
  referenceSchema,
} from '../imports/contract';

const label = z.string().trim().min(1).max(1000);
const hash = z.string().regex(/^[a-f0-9]{64}$/);
export const findingSchema = z.strictObject({
  severity: z.enum(['information', 'warning', 'error', 'review']),
  code: label,
  message: label,
  resource: z.string().optional(),
  row: z.string().optional(),
  field: z.string().optional(),
});
export type Finding = z.infer<typeof findingSchema>;
export const gridSchema = z.strictObject({
  top: z.number().nonnegative(),
  rowHeight: z.number().positive(),
  rows: z.number().int().positive().max(200),
  columns: z
    .array(
      z.strictObject({
        field: label,
        left: z.number().nonnegative(),
        width: z.number().positive(),
      }),
    )
    .min(1)
    .max(20),
});
export const resourceSchema = z.strictObject({
  id: z.string().regex(/^[a-zA-Z0-9_-]{1,100}$/),
  uri: label,
  path: label.optional(),
  required: z.boolean().default(true),
  format: z.enum(['csv', 'html-table', 'records-json', 'image']),
  kind: z.enum(['calendar', 'results', 'standings', 'scorers', 'records']),
  columns: z.record(z.string(), label).default({}),
  delimiter: z.enum([',', ';', '\t']).default(','),
  encoding: z.enum(['utf-8', 'windows-1252']).default('utf-8'),
  grid: gridSchema.optional(),
  preprocessing: z
    .strictObject({
      scale: z.number().min(1).max(4).default(2),
      grayscale: z.boolean().default(true),
      threshold: z.number().int().min(0).max(255).optional(),
      segmentation: z.enum(['table', 'cells']).default('cells'),
    })
    .optional(),
  requireReview: z.boolean().default(false),
  recordType: z.enum(entityTypes).optional(),
  defaults: z.record(z.string(), z.unknown()).default({}),
  fieldTypes: z
    .record(z.string(), z.enum(['text', 'integer', 'json']))
    .default({}),
  valueMap: z.record(z.string(), z.record(z.string(), z.string())).default({}),
  references: z
    .record(z.string(), z.record(z.string(), referenceSchema))
    .default({}),
  scope: z
    .strictObject({
      competition: referenceSchema.optional(),
      stage: referenceSchema.optional(),
      group: referenceSchema.nullable().optional(),
      snapshot: referenceSchema.optional(),
      timezone: label.optional(),
      dateFormat: z.enum(['iso', 'dmy']).default('iso'),
      rounds: z.record(z.string(), referenceSchema).default({}),
      pitches: z.record(z.string(), referenceSchema).default({}),
      teams: z
        .array(
          z.strictObject({
            names: z.array(label).min(1),
            participant: referenceSchema,
            team: referenceSchema.optional(),
          }),
        )
        .default([]),
      matches: z
        .array(
          z.strictObject({
            key: label,
            round: label,
            home: label,
            away: label,
          }),
        )
        .default([]),
    })
    .default({
      dateFormat: 'iso',
      rounds: {},
      pitches: {},
      teams: [],
      matches: [],
    }),
});
export type Resource = z.infer<typeof resourceSchema>;
export const manifestSchema = z
  .strictObject({
    version: z.literal(1),
    adapter: z.enum(['local', 'estadi-atletisme']),
    organization: importSchema.shape.organization,
    source: importSchema.shape.source,
    bootstrap: importSchema.shape.records.default([]),
    access: z
      .strictObject({
        network: z.boolean().default(false),
        authorizationReference: label.optional(),
        reviewedAt: z.iso.datetime({ offset: true }).optional(),
        allowedUrls: z.array(z.url()).max(50).default([]),
        robotsUrl: z.url().optional(),
        robotsHash: hash.optional(),
        termsUrl: z.url().optional(),
        termsHash: hash.optional(),
      })
      .default({ network: false, allowedUrls: [] }),
    resources: z.array(resourceSchema).min(1).max(50),
  })
  .superRefine((m, ctx) => {
    if (new Set(m.resources.map((r) => r.id)).size !== m.resources.length)
      ctx.addIssue({ code: 'custom', message: 'Resource IDs must be unique' });
    for (const [index, resource] of m.resources.entries()) {
      if (resource.format === 'image' && !resource.grid)
        ctx.addIssue({
          code: 'custom',
          path: ['resources', index],
          message: 'Images require an explicitly calibrated grid',
        });
    }
  });
export type Manifest = z.infer<typeof manifestSchema>;
export const rawRowSchema = z.strictObject({
  key: label,
  cells: z.record(z.string(), z.string()),
  confidence: z.record(z.string(), z.number().nullable()).optional(),
  locator: label,
});
export type RawRow = z.infer<typeof rawRowSchema>;
export const extractedSchema = z.strictObject({
  version: z.literal(1),
  manifestHash: hash,
  resources: z.array(
    z.strictObject({
      id: label,
      uri: label,
      hash,
      rows: z.array(rawRowSchema),
      milliseconds: z.number(),
      reused: z.boolean(),
    }),
  ),
  findings: z.array(findingSchema),
  fingerprint: hash,
});
export type Extracted = z.infer<typeof extractedSchema>;
export const reviewSchema = z.strictObject({
  version: z.literal(1),
  fingerprint: hash,
  reviewer: label.refine(
    (v) => v !== 'REPLACE_WITH_REVIEWER',
    'Name the actual reviewer',
  ),
  reviewedAt: z.iso.datetime({ offset: true }),
  decisions: z
    .array(
      z.strictObject({
        resource: label,
        row: label,
        action: z.enum(['confirm', 'correct', 'exclude']),
        cells: z.record(z.string(), z.string()).optional(),
        reason: label,
      }),
    )
    .max(5000),
});
export type Review = z.infer<typeof reviewSchema>;

export const jobStateSchema = z.strictObject({
  version: z.literal(1),
  manifestHash: hash.optional(),
  resources: z.record(
    z.string(),
    z.strictObject({
      uri: label,
      checkedAt: label,
      changedAt: label.optional(),
      hash: hash.optional(),
      etag: z.string().optional(),
      lastModified: z.string().optional(),
      contentType: z.string().optional(),
      status: z.enum([
        'ready',
        'unchanged',
        'removed',
        'unavailable',
        'blocked',
      ]),
      processing: z.enum(['pending', 'extracted', 'failed']).optional(),
      errors: z.array(z.strictObject({ at: label, message: label })),
    }),
  ),
  extractionRuns: z.number().int().nonnegative(),
  lastApplied: z
    .strictObject({ at: label, hash, runId: z.uuid().nullable() })
    .optional(),
});
export type JobState = z.infer<typeof jobStateSchema>;
export type ResourceState = JobState['resources'][string];
