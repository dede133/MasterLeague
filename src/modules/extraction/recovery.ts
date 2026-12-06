import { sql } from 'drizzle-orm';
import type { Database } from '../../db/client';
import { importSchema, type ImportFile } from '../imports/contract';
import { applyImport, getImportResult, previewImport } from '../imports/engine';
import { loadState, rowCompetition } from '../imports/state';
import { registry } from '../imports/registry';
import { canonical } from '../imports/plan';
import type { ImportReport } from '../imports/types';

/** Compensating B02 patch, never DELETE: bounded to the latest update-only lot and unchanged after-images. */
export async function prepareRecovery(
  db: Database,
  base: ImportFile,
  runId: string,
): Promise<ImportFile> {
  const run = await getImportResult(db, base.organization.slug, runId);
  if (!run || run.status !== 'accepted' || !run.report)
    throw new Error('Accepted import run not found in this organization');
  const state = await loadState(db, base);
  const source = state.sources.find((s) => s.key === base.source.key);
  const latest = state.runs
    .filter((r) => r.status === 'accepted' && r.appliedAt)
    .sort((a, b) => b.appliedAt!.getTime() - a.appliedAt!.getTime())[0];
  if (latest?.id !== runId || run.sourceId !== source?.id)
    throw new Error(
      'Recovery is limited to the latest accepted organization run of this source',
    );
  const report = run.report as unknown as ImportReport;
  if (
    report.created ||
    report.identityBindings ||
    report.aliasesCreated ||
    report.metadataChanges.length
  )
    throw new Error(
      'Recovery cannot remove new publications, identities or metadata; prepare an explicit compensating publication instead',
    );
  const records = [];
  for (const change of report.changes.filter((c) => c.action === 'update')) {
    const current = state.rows[change.type].get(change.id);
    if (!current) throw new Error('Recovery target no longer exists');
    for (const [field, values] of Object.entries(change.fields))
      if (canonical(current[field]) !== canonical(values.after))
        throw new Error(
          `Recovery conflict: ${change.type}.${field} changed after this run`,
        );
    const original = {
      ...current,
      ...Object.fromEntries(
        Object.entries(change.fields).map(([field, values]) => [
          field,
          values.before,
        ]),
      ),
    };
    const reverseLinks = Object.fromEntries(
      Object.entries(registry[change.type].links).map(([field, link]) => [
        link.column,
        field,
      ]),
    );
    const data: Record<string, unknown> = {};
    for (const field of Object.keys(change.fields)) {
      if (
        [
          'homeGoals',
          'awayGoals',
          'resultEvidenceId',
          'evidenceId',
          'competitionId',
        ].includes(field)
      )
        continue;
      const value = original[field];
      data[reverseLinks[field] ?? field] =
        value === null
          ? { $clear: true }
          : reverseLinks[field]
            ? { internalId: value }
            : value;
    }
    if (change.type === 'match')
      data.result =
        original.status === 'finished'
          ? { homeGoals: original.homeGoals, awayGoals: original.awayGoals }
          : { $clear: true };
    const competitionId =
      typeof current.competitionId === 'string'
        ? current.competitionId
        : rowCompetition(change.type, current, state.rows);
    records.push({
      type: change.type,
      targetId: change.id,
      ...(competitionId ? { competition: { internalId: competitionId } } : {}),
      locator: `recovery/${runId}/${change.id}`,
      data,
    });
  }
  if (!records.length) throw new Error('Nothing to compensate in this run');
  return importSchema.parse({
    ...base,
    observedAt: new Date().toISOString(),
    records,
    aliases: [],
  });
}
export async function applyRecovery(
  db: Database,
  base: ImportFile,
  runId: string,
) {
  return db.transaction(
    async (tx) => {
      await tx.execute(
        sql`SELECT pg_advisory_xact_lock(hashtextextended(${`football-import:${base.organization.slug}`},0))`,
      );
      // A Drizzle transaction exposes the same read/write/nested-transaction API; B02 uses a savepoint here.
      const scoped = tx as unknown as Database;
      const inverse = await prepareRecovery(scoped, base, runId);
      const preview = await previewImport(scoped, inverse);
      if (preview.errors.length) return preview;
      return applyImport(scoped, inverse);
    },
    { isolationLevel: 'serializable' },
  );
}
