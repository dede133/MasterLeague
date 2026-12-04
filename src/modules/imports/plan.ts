import { createHash, randomUUID } from 'node:crypto';
import { getTableColumns } from 'drizzle-orm';
import { z } from 'zod';
import type * as s from '../../db/schema';
import {
  entityTypes,
  isClear,
  normalizeTeamName,
  type EntityType,
  type ImportFile,
  type ImportRecord,
  type Reference,
} from './contract';
import { registry } from './registry';
import { rowCompetition, type State } from './state';
import type { FieldChange, ImportReport, Row } from './types';
import { validateState } from './validate-state';

export function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value !== null && typeof value === 'object')
    return `{${Object.entries(value)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([k, v]) => `${JSON.stringify(k)}:${canonical(v)}`)
      .join(',')}}`;
  return JSON.stringify(value) ?? 'null';
}
export function inputHash(file: ImportFile) {
  return createHash('sha256').update(canonical(file)).digest('hex');
}
export class PlanError extends Error {
  constructor(
    public code: string,
    message: string,
  ) {
    super(message);
  }
}
export type PlannedRecord = {
  type: EntityType;
  row: Row;
  before: Row | undefined;
  evidenceId: string;
  record: ImportRecord;
  index: number;
};
export type PlannedIdentity = typeof s.externalIdentities.$inferInsert & {
  id: string;
};
export type PlannedAlias = typeof s.teamAliases.$inferInsert & {
  id: string;
  locator: string;
  original: Record<string, unknown>;
};
export type Plan = {
  report: ImportReport;
  runId: string;
  state: State;
  organization: typeof s.organizations.$inferInsert & { id: string };
  source: typeof s.sources.$inferInsert & { id: string };
  records: PlannedRecord[];
  identities: PlannedIdentity[];
  aliases: PlannedAlias[];
};
const organizationRow = z.object({
  id: z.uuid(),
  slug: z.string(),
  name: z.string(),
  timezone: z.string(),
  locale: z.string(),
  dataKind: z.enum(['official', 'synthetic']),
  branding: z
    .object({
      primaryColor: z.string().optional(),
      logoUrl: z.string().optional(),
    })
    .nullable(),
});

export function createPlan(file: ImportFile, loaded: State): Plan {
  const report: ImportReport = {
    version: 1,
    status: 'preview',
    inputHash: inputHash(file),
    organization: file.organization.slug,
    source: file.source.key,
    runId: null,
    created: 0,
    updated: 0,
    unchanged: 0,
    identityBindings: 0,
    aliasesCreated: 0,
    metadataChanges: [],
    metadataDetails: {},
    changes: [],
    warnings: [],
    errors: [],
    discrepancies: [],
  };
  const state: State = {
    ...loaded,
    rows: Object.fromEntries(
      entityTypes.map((type) => [type, new Map(loaded.rows[type])]),
    ) as State['rows'],
  };
  const candidate = {
    ...loaded.organization,
    ...file.organization.data,
    id: loaded.organization?.id ?? randomUUID(),
    slug: file.organization.slug,
    branding:
      file.organization.data.branding === undefined
        ? (loaded.organization?.branding ?? null)
        : isClear(file.organization.data.branding)
          ? null
          : file.organization.data.branding,
  };
  const parsedOrganization = organizationRow.safeParse(candidate);
  const organization = parsedOrganization.success
    ? parsedOrganization.data
    : {
        id: candidate.id,
        slug: file.organization.slug,
        name: '',
        timezone: '',
        locale: '',
        dataKind: file.source.dataKind,
        branding: null,
      };
  const byKey = loaded.sources.find((source) => source.key === file.source.key);
  const byTarget = file.source.targetId
    ? loaded.sources.find((source) => source.id === file.source.targetId)
    : undefined;
  const oldSource = byTarget ?? byKey;
  const source = {
    id: oldSource?.id ?? randomUUID(),
    organizationId: organization.id,
    key: file.source.key,
    name: file.source.name,
    adapter: file.source.adapter,
    uri: file.source.uri,
    dataKind: file.source.dataKind,
    permission: file.source.permission,
  };
  const plan: Plan = {
    report,
    runId: randomUUID(),
    state,
    organization,
    source,
    records: [],
    identities: [],
    aliases: [],
  };
  const rootError = (code: string, message: string) =>
    report.errors.push({ code, message });
  if (!parsedOrganization.success)
    rootError(
      'organization-incomplete',
      'Creating an organization requires name, timezone, locale and dataKind',
    );
  if (
    file.organization.targetId &&
    loaded.organization?.id !== file.organization.targetId
  )
    rootError(
      'organization-target-mismatch',
      'Explicit organization does not match the selected platform slug',
    );
  if (file.source.targetId && !byTarget)
    rootError(
      'unknown-source-target',
      'Source target is absent from this organization',
    );
  if (
    (byKey && byTarget && byKey.id !== byTarget.id) ||
    (oldSource?.key && oldSource.key !== file.source.key)
  )
    rootError(
      'source-key-conflict',
      'A source key cannot be silently rebound or renamed',
    );
  if (
    organization.dataKind !== source.dataKind ||
    (loaded.organization &&
      loaded.organization.dataKind !== organization.dataKind) ||
    (oldSource && oldSource.dataKind !== source.dataKind)
  )
    rootError(
      'data-kind-mismatch',
      'Do not mix synthetic and official records or relabel an existing source',
    );
  if (
    (source.dataKind === 'official' &&
      (source.permission !== 'authorized' ||
        !file.source.authorizationReference)) ||
    (source.dataKind === 'synthetic' && source.permission !== 'synthetic')
  )
    rootError(
      'source-not-authorized',
      'Official input requires authorized permission and an authorization reference; synthetic input must be labelled synthetic',
    );
  if (
    !loaded.organization ||
    canonical(loaded.organization) !== canonical(organization)
  ) {
    report.metadataChanges.push(
      loaded.organization ? 'organization:update' : 'organization:create',
    );
    report.metadataDetails.organization = {
      before: loaded.organization ?? null,
      after: organization,
    };
  }
  if (!oldSource || canonical(oldSource) !== canonical(source)) {
    report.metadataChanges.push(oldSource ? 'source:update' : 'source:create');
    report.metadataDetails.source = {
      before: oldSource ?? null,
      after: source,
    };
  }
  if (report.errors.length) {
    report.status = 'blocked';
    return plan;
  }

  const identityKey = (
    type: EntityType,
    competitionId: string | null,
    externalId: string,
  ) => JSON.stringify([type, competitionId, externalId]);
  const identities = new Map(
    loaded.identities
      .filter((i) => i.sourceId === source.id)
      .map((i) => [
        identityKey(i.entityType as EntityType, i.competitionId, i.externalId),
        i,
      ]),
  );
  const scopeFor = (type: EntityType, competitionId: string | null) =>
    registry[type].scoped ? competitionId : null;
  const requireTarget = (
    type: EntityType,
    id: string,
    competitionId: string | null,
  ): Row => {
    const row = state.rows[type].get(id);
    if (!row || row.organizationId !== organization.id)
      throw new PlanError(
        'unknown-reference',
        `Unknown ${type} reference in this organization`,
      );
    if (
      registry[type].scoped &&
      (competitionId === null ||
        rowCompetition(type, row, state.rows) !== competitionId)
    )
      throw new PlanError(
        'competition-mismatch',
        `${type} belongs to another competition`,
      );
    return row;
  };
  function resolve(
    type: EntityType,
    ref: Reference,
    competitionId: string | null,
  ): string {
    if ('internalId' in ref)
      return requireTarget(type, ref.internalId, competitionId).id;
    if ('externalId' in ref) {
      const identity = identities.get(
        identityKey(type, scopeFor(type, competitionId), ref.externalId),
      );
      if (!identity)
        throw new PlanError(
          'unknown-reference',
          `Unknown external ${type} key: ${ref.externalId}`,
        );
      return requireTarget(type, identity.targetId, competitionId).id;
    }
    if (type !== 'team' || !competitionId)
      throw new PlanError(
        'name-scope-required',
        'Team name resolution requires a competition',
      );
    const normalized = normalizeTeamName(ref.name);
    const candidates = new Set<string>();
    for (const alias of [...loaded.aliases, ...plan.aliases])
      if (
        alias.sourceId === source.id &&
        alias.competitionId === competitionId &&
        alias.normalizedName === normalized
      )
        candidates.add(alias.teamId);
    for (const entry of state.rows.entry.values())
      if (entry.competitionId === competitionId) {
        const team = state.rows.team.get(String(entry.teamId));
        if (
          typeof team?.name === 'string' &&
          normalizeTeamName(team.name) === normalized
        )
          candidates.add(team.id);
      }
    if (candidates.size !== 1)
      throw new PlanError(
        candidates.size ? 'ambiguous-team' : 'unknown-team',
        `Name "${ref.name}" has ${candidates.size} candidates; provide an explicit correspondence`,
      );
    return requireTarget('team', [...candidates][0]!, null).id;
  }
  const fileKeys = new Set<string>();
  const fileTargets = new Set<string>();
  const touchedCompetitions = new Set<string>();
  function processRecord(record: ImportRecord, index: number) {
    const type = record.type;
    const def = registry[type];
    const competitionId = record.competition
      ? resolve('competition', record.competition, null)
      : null;
    if (def.scoped && !competitionId)
      throw new PlanError(
        'competition-required',
        `${type} requires competition context`,
      );
    const externalKey = record.externalId
      ? identityKey(type, scopeFor(type, competitionId), record.externalId)
      : undefined;
    if (externalKey && fileKeys.has(externalKey))
      throw new PlanError(
        'duplicate-record',
        'Repeated external identity in the same file',
      );
    if (externalKey) fileKeys.add(externalKey);
    const binding = externalKey ? identities.get(externalKey) : undefined;
    if (record.targetId && binding && binding.targetId !== record.targetId)
      throw new PlanError(
        'identity-rebinding',
        'An external identity already points to another record',
      );
    let targetId = record.targetId ?? binding?.targetId;
    if (!targetId && record.type === 'team' && record.lookupName)
      targetId = resolve('team', { name: record.lookupName }, competitionId);
    let before: Row | undefined;
    if (targetId) before = requireTarget(type, targetId, competitionId);
    else {
      if (!record.externalId)
        throw new PlanError(
          'identity-required',
          'New records require a durable external or operator-assigned key',
        );
      targetId = randomUUID();
    }
    const targetKey = JSON.stringify([type, targetId]);
    if (fileTargets.has(targetKey))
      throw new PlanError(
        'duplicate-target',
        'Multiple records update the same internal entity in one file',
      );
    fileTargets.add(targetKey);
    const row: Row = before
      ? { ...before }
      : {
          id: targetId,
          organizationId: organization.id,
          ...Object.fromEntries(def.nullable.map((column) => [column, null])),
        };
    if ('competitionId' in getTableColumns(def.table))
      row.competitionId = competitionId;
    const intent: Record<string, FieldChange['intent']> = {};
    for (const [field, input] of Object.entries(record.data)) {
      if (input === undefined) continue;
      const value = isClear(input) ? null : input;
      const mode = isClear(input)
        ? 'clear'
        : input === null
          ? 'unknown'
          : 'set';
      if (type === 'match' && field === 'result') {
        const score = value as { homeGoals: number; awayGoals: number } | null;
        row.homeGoals = score?.homeGoals ?? null;
        row.awayGoals = score?.awayGoals ?? null;
        intent.homeGoals = mode;
        intent.awayGoals = mode;
        continue;
      }
      const link = def.links[field];
      const column = link?.column ?? field;
      row[column] = link
        ? value === null
          ? null
          : resolve(link.type, value as Reference, competitionId)
        : value;
      if (
        column === 'scheduledTime' &&
        typeof row[column] === 'string' &&
        row[column].length === 5
      )
        row[column] += ':00';
      if (column === 'publishedAt' && typeof row[column] === 'string')
        row[column] = new Date(row[column]).toISOString();
      intent[column] = mode;
    }
    for (const field of def.required)
      if (row[field] === null || row[field] === undefined)
        throw new PlanError(
          'missing-required',
          `Creating ${type} requires ${field}`,
        );
    for (const field of def.immutable)
      if (before && canonical(before[field]) !== canonical(row[field]))
        throw new PlanError(
          'immutable-hierarchy',
          `${type}.${field} cannot be reparented by this importer`,
        );
    const fields: Record<string, FieldChange> = {};
    for (const [column, after] of Object.entries(row)) {
      if (
        ['id', 'organizationId', 'evidenceId', 'resultEvidenceId'].includes(
          column,
        )
      )
        continue;
      if (!before || canonical(before[column]) !== canonical(after))
        fields[column] = {
          before: before?.[column] ?? null,
          after,
          intent: intent[column] ?? (after === null ? 'unknown' : 'set'),
        };
    }
    const action = !before
      ? 'create'
      : Object.keys(fields).length
        ? 'update'
        : 'unchanged';
    const evidenceId = randomUUID();
    if (def.evidence && action !== 'unchanged') row.evidenceId = evidenceId;
    if (type === 'match') {
      if (row.status !== 'finished') row.resultEvidenceId = null;
      else if (
        !before ||
        fields.homeGoals ||
        fields.awayGoals ||
        fields.status ||
        fields.homeParticipantId ||
        fields.awayParticipantId
      )
        row.resultEvidenceId = evidenceId;
    }
    state.rows[type].set(targetId, row);
    plan.records.push({ type, row, before, evidenceId, record, index });
    report.changes.push({
      type,
      externalId: record.externalId ?? null,
      id: targetId,
      action,
      fields,
      locator: record.locator,
    });
    report[
      action === 'create'
        ? 'created'
        : action === 'update'
          ? 'updated'
          : 'unchanged'
    ]++;
    if (
      externalKey &&
      record.externalId &&
      (!binding || action !== 'unchanged')
    ) {
      const identity: PlannedIdentity = {
        id: binding?.id ?? randomUUID(),
        organizationId: organization.id,
        sourceId: source.id,
        entityType: type,
        competitionId: scopeFor(type, competitionId),
        externalId: record.externalId,
        targetId,
        evidenceId,
      };
      plan.identities.push(identity);
      identities.set(externalKey, {
        ...identity,
        competitionId: identity.competitionId ?? null,
      });
      if (!binding) report.identityBindings++;
    }
    if (type === 'competition') touchedCompetitions.add(targetId);
    if (competitionId) touchedCompetitions.add(competitionId);
  }
  function processAliases() {
    const seen = new Set<string>();
    for (const [index, alias] of file.aliases.entries()) {
      try {
        const competitionId = resolve('competition', alias.competition, null);
        const teamId = resolve('team', alias.team, competitionId);
        const normalizedName = normalizeTeamName(alias.name);
        const key = JSON.stringify([competitionId, normalizedName]);
        if (seen.has(key))
          throw new PlanError(
            'duplicate-alias',
            'Repeated or ambiguous normalized alias declaration',
          );
        seen.add(key);
        const candidates = [...loaded.aliases, ...plan.aliases].filter(
          (a) =>
            a.sourceId === source.id &&
            a.competitionId === competitionId &&
            a.normalizedName === normalizedName,
        );
        if (candidates.some((a) => a.teamId !== teamId))
          throw new PlanError(
            'ambiguous-alias',
            'Alias already denotes another team; use an explicit team reference',
          );
        if (!candidates.length)
          plan.aliases.push({
            id: randomUUID(),
            organizationId: organization.id,
            sourceId: source.id,
            competitionId,
            teamId,
            name: alias.name,
            normalizedName,
            evidenceId: randomUUID(),
            locator: `aliases/${index}:${alias.locator}`,
            original: { ...alias },
          });
      } catch (error) {
        if (!(error instanceof PlanError)) throw error;
        report.errors.push({
          code: error.code,
          message: error.message,
          record: alias.locator,
        });
      }
    }
    report.aliasesCreated = plan.aliases.length;
  }
  for (const type of entityTypes) {
    if (type === 'entry') processAliases();
    for (const [index, record] of file.records.entries()) {
      if (record.type !== type) continue;
      try {
        processRecord(record, index);
      } catch (error) {
        if (!(error instanceof PlanError)) throw error;
        report.errors.push({
          code: error.code,
          message: error.message,
          record: record.locator,
        });
      }
    }
  }
  validateState(plan, touchedCompetitions);
  if (report.errors.length) report.status = 'blocked';
  return plan;
}
