import { and, eq, getTableColumns, sql } from 'drizzle-orm';
import type { Database } from '../../db/client';
import * as s from '../../db/schema';
import { importSchema, type ImportFile } from './contract';
import { createPlan, type Plan } from './plan';
import { registry } from './registry';
import { loadState, type Store } from './state';
import type { ImportReport } from './types';

export async function previewImport(
  db: Database,
  input: unknown,
): Promise<ImportReport> {
  const file = importSchema.parse(input);
  return db.transaction(
    async (tx) => createPlan(file, await loadState(tx, file)).report,
    { isolationLevel: 'repeatable read', accessMode: 'read only' },
  );
}
async function writePlan(
  store: Store,
  file: ImportFile,
  plan: Plan,
): Promise<ImportReport> {
  const { report, organization, source } = plan;
  const prior = plan.state.runs
    .filter(
      (run) =>
        run.sourceId === source.id &&
        run.inputHash === report.inputHash &&
        run.status === 'accepted' &&
        run.report,
    )
    .sort(
      (a, b) => (b.appliedAt?.getTime() ?? 0) - (a.appliedAt?.getTime() ?? 0),
    )[0];
  const hasWrites =
    report.created +
      report.updated +
      report.identityBindings +
      report.aliasesCreated +
      report.metadataChanges.length >
    0;
  if (!hasWrites && prior)
    return { ...report, status: 'unchanged', runId: prior.id };
  const now = new Date();
  report.runId = plan.runId;
  report.status = hasWrites ? 'applied' : 'unchanged';
  if (report.metadataChanges.includes('organization:create'))
    await store.insert(s.organizations).values(organization);
  else if (report.metadataChanges.includes('organization:update'))
    await store
      .update(s.organizations)
      .set(organization)
      .where(eq(s.organizations.id, organization.id));
  if (report.metadataChanges.includes('source:create'))
    await store.insert(s.sources).values(source);
  else if (report.metadataChanges.includes('source:update'))
    await store
      .update(s.sources)
      .set(source)
      .where(
        and(
          eq(s.sources.id, source.id),
          eq(s.sources.organizationId, organization.id),
        ),
      );
  await store.insert(s.importRuns).values({
    id: plan.runId,
    organizationId: organization.id,
    sourceId: source.id,
    adapterVersion: file.source.adapterVersion ?? 'unspecified',
    inputHash: report.inputHash,
    observedAt: new Date(file.observedAt),
    status: 'pending',
  });
  const changedEvidence = new Set(
    plan.identities.map((identity) => identity.evidenceId),
  );
  for (const item of plan.records) {
    const changed =
      !item.before ||
      report.changes.find(
        (change) => change.id === item.row.id && change.type === item.type,
      )?.action !== 'unchanged';
    if (!changed && !changedEvidence.has(item.evidenceId)) continue;
    await store.insert(s.evidence).values({
      id: item.evidenceId,
      organizationId: organization.id,
      importRunId: plan.runId,
      locator: `records/${item.index}:${item.record.locator}`,
      original: { record: item.record, targetId: item.row.id },
    });
    if (!changed) continue;
    const table = registry[item.type].table;
    const columns = getTableColumns(table);
    const values = { ...item.row };
    for (const [key, column] of Object.entries(columns))
      if (column.dataType === 'date' && typeof values[key] === 'string')
        values[key] = new Date(values[key]);
    if (!item.before) await store.insert(table).values(values);
    else {
      await store
        .update(table)
        .set(values)
        .where(
          and(
            eq(columns.id!, item.row.id),
            eq(columns.organizationId!, organization.id),
          ),
        );
    }
  }
  for (const alias of plan.aliases) {
    const { locator, original, ...values } = alias;
    await store.insert(s.evidence).values({
      id: values.evidenceId,
      organizationId: organization.id,
      importRunId: plan.runId,
      locator,
      original,
    });
    await store.insert(s.teamAliases).values(values);
  }
  for (const identity of plan.identities)
    await store
      .insert(s.externalIdentities)
      .values(identity)
      .onConflictDoUpdate({
        target: [
          s.externalIdentities.organizationId,
          s.externalIdentities.sourceId,
          s.externalIdentities.entityType,
          s.externalIdentities.competitionId,
          s.externalIdentities.externalId,
        ],
        set: { evidenceId: identity.evidenceId },
      });
  // Observations and field-level changes are sufficient audit history; no event log.
  await store
    .update(s.importRuns)
    .set({
      status: 'accepted',
      appliedAt: now,
      report: {
        ...report,
        provenance: {
          uri: file.source.uri,
          observedAt: file.observedAt,
          dataKind: file.source.dataKind,
          authorizationReference: file.source.authorizationReference ?? null,
        },
        input: file,
      },
    })
    .where(
      and(
        eq(s.importRuns.id, plan.runId),
        eq(s.importRuns.organizationId, organization.id),
      ),
    );
  return report;
}

/** Rebuilds the plan under a transaction. A preview is never trusted as writable state. */
export async function applyImport(
  db: Database,
  input: unknown,
): Promise<ImportReport> {
  const file = importSchema.parse(input);
  let latest: ImportReport | undefined;
  let context: Plan | undefined;
  let outcome: ImportReport;
  try {
    outcome = await db.transaction(
      async (tx) => {
        await tx.execute(
          sql`SELECT pg_advisory_xact_lock(hashtextextended(${`football-import:${file.organization.slug}`},0))`,
        );
        const plan = createPlan(file, await loadState(tx, file));
        context = plan;
        latest = plan.report;
        if (plan.report.errors.length) return plan.report;
        return writePlan(tx, file, plan);
      },
      { isolationLevel: 'serializable' },
    );
  } catch (error) {
    if (!latest) throw error;
    let cause: unknown = error;
    while (cause instanceof Error && cause.cause instanceof Error)
      cause = cause.cause;
    const code =
      cause instanceof Error &&
      'code' in cause &&
      typeof cause.code === 'string'
        ? cause.code
        : 'unknown';
    outcome = {
      ...latest,
      status: 'failed',
      runId: null,
      errors: [
        ...latest.errors,
        {
          code: 'transaction-rolled-back',
          message: `PostgreSQL rejected the transaction (${code}); no changes committed. Revalidate before retrying.`,
        },
      ],
    };
  }
  // Only failure metadata may survive a rejected apply. Never create an organization
  // or source just to store a failed attempt. Preview never reaches this path.
  const existingSourceId = context?.source.id;
  if (
    (outcome.status === 'blocked' || outcome.status === 'failed') &&
    context?.state.organization &&
    context.state.sources.some((source) => source.id === existingSourceId)
  ) {
    const id = context.runId;
    try {
      await db.insert(s.importRuns).values({
        id,
        organizationId: context.organization.id,
        sourceId: context.source.id,
        adapterVersion: file.source.adapterVersion ?? 'unspecified',
        inputHash: outcome.inputHash,
        observedAt: new Date(file.observedAt),
        status: 'failed',
        report: { ...outcome, runId: id },
      });
      outcome = { ...outcome, runId: id };
    } catch {
      outcome.warnings.push({
        code: 'failure-report-not-persisted',
        message:
          'The rejected attempt could not be recorded; this returned report remains available.',
      });
    }
  }
  return outcome;
}

export async function getImportResult(
  db: Database,
  organizationSlug: string,
  runId: string,
) {
  const id = importSchema.shape.organization.shape.slug.parse(organizationSlug);
  // Validate UUID separately; never use a run ID as permission or organization scope.
  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      runId,
    )
  )
    throw new Error('Invalid run ID');
  const [organization] = await db
    .select({ id: s.organizations.id })
    .from(s.organizations)
    .where(eq(s.organizations.slug, id));
  if (!organization) return null;
  const [run] = await db
    .select()
    .from(s.importRuns)
    .where(
      and(
        eq(s.importRuns.organizationId, organization.id),
        eq(s.importRuns.id, runId),
      ),
    )
    .limit(1);
  return run ?? null;
}
