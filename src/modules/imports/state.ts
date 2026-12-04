import { eq, getTableColumns } from 'drizzle-orm';
import type { Database } from '../../db/client';
import * as s from '../../db/schema';
import { entityTypes, type EntityType, type ImportFile } from './contract';
import { registry } from './registry';
import type { Row } from './types';

export type Store = Pick<Database, 'select' | 'insert' | 'update' | 'execute'>;
export type State = {
  organization: typeof s.organizations.$inferSelect | undefined;
  sources: (typeof s.sources.$inferSelect)[];
  identities: (typeof s.externalIdentities.$inferSelect)[];
  aliases: (typeof s.teamAliases.$inferSelect)[];
  runs: (typeof s.importRuns.$inferSelect)[];
  rows: Record<EntityType, Map<string, Row>>;
};
export function emptyRows(): State['rows'] {
  return Object.fromEntries(
    entityTypes.map((type) => [type, new Map<string, Row>()]),
  ) as State['rows'];
}
function normalized(value: unknown): unknown {
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map(normalized);
  if (value !== null && typeof value === 'object')
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, normalized(v)]),
    );
  return value;
}
export function toRow(input: Record<string, unknown>): Row {
  const row = normalized(input) as Record<string, unknown>;
  if (typeof row.id !== 'string' || typeof row.organizationId !== 'string')
    throw new Error('Invalid persisted identity');
  return { ...row, id: row.id, organizationId: row.organizationId };
}
export async function loadState(
  store: Store,
  file: ImportFile,
): Promise<State> {
  const [organization] = await store
    .select()
    .from(s.organizations)
    .where(eq(s.organizations.slug, file.organization.slug))
    .limit(1);
  const state: State = {
    organization,
    sources: [],
    identities: [],
    aliases: [],
    runs: [],
    rows: emptyRows(),
  };
  if (!organization) return state;
  for (const type of entityTypes) {
    const table = registry[type].table;
    const columns = getTableColumns(table);
    const rows = await store
      .select()
      .from(table)
      .where(eq(columns.organizationId!, organization.id));
    for (const raw of rows) {
      const row = toRow(raw);
      state.rows[type].set(row.id, row);
    }
  }
  state.sources = await store
    .select()
    .from(s.sources)
    .where(eq(s.sources.organizationId, organization.id));
  state.identities = await store
    .select()
    .from(s.externalIdentities)
    .where(eq(s.externalIdentities.organizationId, organization.id));
  state.aliases = await store
    .select()
    .from(s.teamAliases)
    .where(eq(s.teamAliases.organizationId, organization.id));
  state.runs = await store
    .select()
    .from(s.importRuns)
    .where(eq(s.importRuns.organizationId, organization.id));
  return state;
}
export function rowCompetition(
  type: EntityType,
  row: Row,
  rows: State['rows'],
): string | null {
  if (!registry[type].scoped) return null;
  if (typeof row.competitionId === 'string') return row.competitionId;
  const stage =
    typeof row.stageId === 'string' ? rows.stage.get(row.stageId) : undefined;
  return typeof stage?.competitionId === 'string' ? stage.competitionId : null;
}
