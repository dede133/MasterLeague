import { z } from 'zod';
import {
  importSchema,
  normalizeTeamName,
  type ImportFile,
  type Reference,
} from '../imports/contract';
import { canonical } from '../imports/plan';
import {
  type Manifest,
  type Extracted,
  type Review,
  type Finding,
  type Resource,
  type RawRow,
} from './contracts';
import { objectHash } from './files';
import { whitespace } from './structured';

class CellError extends Error {
  constructor(
    public field: string,
    message: string,
    public severity: Finding['severity'] = 'review',
  ) {
    super(message);
  }
}
const same = (a: unknown, b: unknown) => canonical(a) === canonical(b);
function integer(value: string, field: string) {
  if (!/^-?\d+$/.test(value) || !Number.isSafeInteger(Number(value)))
    throw new CellError(
      field,
      `Ambiguous or invalid integer: ${value || '(empty)'}`,
    );
  return Number(value);
}
function team(name: string, resource: Resource) {
  const found = resource.scope.teams.filter((t) =>
    t.names.some((n) => normalizeTeamName(n) === normalizeTeamName(name)),
  );
  if (found.length !== 1)
    throw new CellError(
      'team',
      `Team name has ${found.length} explicit correspondences: ${name}`,
    );
  return found[0]!;
}
function known(value: string, map: Record<string, Reference>, field: string) {
  const found = Object.entries(map).filter(
    ([name]) => normalizeTeamName(name) === normalizeTeamName(value),
  );
  if (found.length !== 1)
    throw new CellError(field, `Unknown or ambiguous ${field}: ${value}`);
  return found[0]![1];
}
function date(value: string, resource: Resource) {
  if (value === '~') return { $clear: true };
  if (!value) return null;
  let iso = value;
  if (resource.scope.dateFormat === 'dmy') {
    const parts = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
    if (!parts)
      throw new CellError(
        'date',
        `Date needs an explicit day, month and year: ${value}`,
      );
    iso = `${parts[3]}-${parts[2]}-${parts[1]}`;
  }
  if (!z.iso.date().safeParse(iso).success)
    throw new CellError('date', `Invalid calendar date: ${value}`);
  return iso;
}
function recordFromRow(resource: Resource, row: RawRow): unknown {
  if (resource.format === 'records-json') return JSON.parse(row.cells.record!);
  const cells = Object.fromEntries(
    Object.entries(row.cells).map(([field, value]) => {
      const mapping = resource.valueMap[field];
      return [
        field,
        mapping && Object.hasOwn(mapping, value)
          ? mapping[value]!
          : whitespace(value),
      ];
    }),
  );
  const scope = resource.scope;
  let externalId = cells.id;
  const data: Record<string, unknown> = { ...resource.defaults };
  if (resource.kind === 'records') {
    if (!resource.recordType)
      throw new CellError(
        'recordType',
        'Generic tables require an explicit B02 entity type',
        'error',
      );
    for (const [field, value] of Object.entries(cells)) {
      if (field === 'id') continue;
      if (value === '~') data[field] = { $clear: true };
      else if (!value) data[field] = null;
      else if (resource.references[field])
        data[field] = known(value, resource.references[field], field);
      else if (resource.fieldTypes[field] === 'integer')
        data[field] = integer(value, field);
      else if (resource.fieldTypes[field] === 'json')
        data[field] = JSON.parse(value);
      else data[field] = value;
    }
    if (!externalId)
      throw new CellError(
        'id',
        'Stable source/operator ID required; IDs are never derived from URLs',
      );
    return {
      type: resource.recordType,
      externalId,
      ...(scope.competition ? { competition: scope.competition } : {}),
      locator: row.locator,
      data,
    };
  }
  if (!scope.competition || !scope.stage)
    throw new CellError(
      'scope',
      'Sporting resource needs a verified competition and phase',
      'error',
    );
  data.stage = scope.stage;
  let type: string;
  if (resource.kind === 'calendar' || resource.kind === 'results') {
    type = 'match';
    if (
      resource.kind === 'results' &&
      !('score' in cells) &&
      !('homeGoals' in cells && 'awayGoals' in cells)
    )
      throw new CellError(
        'score',
        'Results require explicit source score columns; missing values cannot silently reuse a previous result',
        'error',
      );
    const home = team(cells.home ?? '', resource),
      away = team(cells.away ?? '', resource);
    data.home = home.participant;
    data.away = away.participant;
    data.round = known(cells.round ?? '', scope.rounds, 'round');
    if (scope.group !== undefined) data.group = scope.group;
    const matches = scope.matches.filter(
      (m) =>
        same(known(m.round, scope.rounds, 'round'), data.round) &&
        same(team(m.home, resource).participant, data.home) &&
        same(team(m.away, resource).participant, data.away),
    );
    if (resource.kind === 'results' || scope.matches.length) {
      if (
        matches.length !== 1 ||
        (externalId && externalId !== matches[0]?.key)
      )
        throw new CellError(
          'id',
          'Result/fixture does not match exactly one known scheduled match',
        );
      externalId ??= matches[0]!.key;
    }
    if (scope.timezone) data.timezone = scope.timezone;
    if ('date' in cells) {
      data.scheduledDate = date(cells.date!, resource);
      data.dateRaw = cells.date || null;
    }
    if ('time' in cells) {
      if (
        cells.time &&
        cells.time !== '~' &&
        !/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(cells.time)
      )
        throw new CellError('time', `Invalid time: ${cells.time}`);
      data.scheduledTime =
        cells.time === '~' ? { $clear: true } : cells.time || null;
    }
    if ('pitch' in cells)
      data.pitch =
        cells.pitch === '~'
          ? { $clear: true }
          : cells.pitch
            ? known(cells.pitch, scope.pitches, 'pitch')
            : null;
    if (cells.status) data.status = cells.status;
    if ('score' in cells && cells.score) {
      const score = /^(\d+)\s*[-–:]\s*(\d+)$/.exec(cells.score);
      if (!score)
        throw new CellError('score', `Ambiguous score: ${cells.score}`);
      data.result = {
        homeGoals: integer(score[1]!, 'score'),
        awayGoals: integer(score[2]!, 'score'),
      };
    } else if ('homeGoals' in cells || 'awayGoals' in cells) {
      if (cells.homeGoals === '~' && cells.awayGoals === '~')
        data.result = { $clear: true };
      else
        data.result = {
          homeGoals: integer(cells.homeGoals ?? '', 'homeGoals'),
          awayGoals: integer(cells.awayGoals ?? '', 'awayGoals'),
        };
    }
  } else {
    if (!scope.snapshot)
      throw new CellError(
        'snapshot',
        'Published ranking needs an explicit publication identity',
        'error',
      );
    data.snapshot = scope.snapshot;
    if (resource.kind === 'standings') {
      type = 'standing';
      data.participant = team(cells.team ?? '', resource).participant;
      for (const field of [
        'rank',
        'played',
        'won',
        'drawn',
        'lost',
        'goalsFor',
        'goalsAgainst',
        'goalDifference',
        'points',
      ])
        if (field in cells)
          data[field] =
            cells[field] === '~'
              ? { $clear: true }
              : cells[field]
                ? integer(cells[field]!, field)
                : null;
    } else {
      type = 'scorer';
      if (!cells.player)
        throw new CellError('player', 'Published player name missing');
      data.displayName = cells.player;
      data.participant = cells.team
        ? team(cells.team, resource).participant
        : null;
      data.goals = integer(cells.goals ?? '', 'goals');
      if ('rank' in cells)
        data.rank = cells.rank ? integer(cells.rank, 'rank') : null;
    }
  }
  if (!externalId)
    throw new CellError(
      'id',
      'Stable source/operator ID required; rank/name/order are not player identities',
    );
  return {
    type,
    externalId,
    competition: scope.competition,
    locator: row.locator,
    data,
  };
}

function sportingChecks(file: ImportFile, findings: Finding[]) {
  for (const record of file.records) {
    if (record.type === 'standing') {
      const r = record.data;
      if (
        [r.played, r.won, r.drawn, r.lost].every(
          (v) => typeof v === 'number',
        ) &&
        r.played !== Number(r.won) + Number(r.drawn) + Number(r.lost)
      )
        findings.push({
          severity: 'warning',
          code: 'published-arithmetic',
          message: 'Published PJ differs from V+E+D; original retained',
          row: record.externalId,
        });
      if (
        [r.goalsFor, r.goalsAgainst, r.goalDifference].every(
          (v) => typeof v === 'number',
        ) &&
        r.goalDifference !== Number(r.goalsFor) - Number(r.goalsAgainst)
      )
        findings.push({
          severity: 'warning',
          code: 'published-goal-difference',
          message: 'Published DG differs from GF-GC; original retained',
          row: record.externalId,
        });
    }
  }
  const rankings = file.records.filter((r) => r.type === 'ranking');
  for (const snapshot of rankings.filter((r) => r.data.kind === 'scorers')) {
    const header = snapshot.data;
    if (typeof header.throughRoundOrder !== 'number') continue;
    const comparable = rankings.filter(
      (r) =>
        r.data.kind === 'standings' &&
        same(r.competition, snapshot.competition) &&
        same(r.data.stage, header.stage) &&
        same(r.data.group ?? null, header.group ?? null) &&
        r.data.throughRoundOrder === header.throughRoundOrder,
    );
    if (
      comparable.length !== 1 ||
      !snapshot.externalId ||
      !comparable[0]?.externalId
    )
      continue;
    const scorerRows = file.records.filter(
      (r) =>
        r.type === 'scorer' &&
        same(r.competition, snapshot.competition) &&
        same(r.data.snapshot, { externalId: snapshot.externalId }),
    );
    for (const standing of file.records.filter(
      (r) =>
        r.type === 'standing' &&
        same(r.competition, snapshot.competition) &&
        same(r.data.snapshot, { externalId: comparable[0]!.externalId }),
    )) {
      if (standing.type !== 'standing') continue;
      if (typeof standing.data.goalsFor !== 'number') continue;
      const attributed = scorerRows.reduce(
        (n, r) =>
          n +
          (r.type === 'scorer' &&
          same(r.data.participant, standing.data.participant)
            ? (r.data.goals ?? 0)
            : 0),
        0,
      );
      if (attributed > standing.data.goalsFor)
        findings.push({
          severity: 'error',
          code: 'individual-goals-exceed-team',
          message:
            'Individual published goals exceed collective GF at the same explicit cutoff',
          row: standing.externalId,
        });
    }
  }
}

export function normalizeExtraction(
  manifest: Manifest,
  extracted: Extracted,
  observedAt: string,
  review?: Review,
) {
  const findings: Finding[] = [...extracted.findings];
  const records = [...manifest.bootstrap];
  const origins = new Map<
    string,
    { index: number; kind: Resource['kind']; resource: string }
  >();
  if (review && review.fingerprint !== extracted.fingerprint)
    findings.push({
      severity: 'error',
      code: 'stale-review',
      message: 'Review fingerprint does not match the extracted inputs',
    });
  const decisions = new Map<string, Review['decisions'][number]>();
  const validKeys = new Set(
    extracted.resources.flatMap((r) =>
      r.rows.map((row) => `${r.id}/${row.key}`),
    ),
  );
  for (const decision of review?.decisions ?? []) {
    const key = `${decision.resource}/${decision.row}`;
    if (!validKeys.has(key) || decisions.has(key))
      findings.push({
        severity: 'error',
        code: 'invalid-review-row',
        message: 'Review contains an unknown or duplicate row',
        resource: decision.resource,
        row: decision.row,
      });
    decisions.set(key, decision);
  }
  for (const input of extracted.resources) {
    const resource = manifest.resources.find((r) => r.id === input.id);
    if (!resource) {
      findings.push({
        severity: 'error',
        code: 'resource-missing',
        message: 'Manifest resource changed after extraction',
        resource: input.id,
      });
      continue;
    }
    for (const row of input.rows) {
      const decision =
        review?.fingerprint === extracted.fingerprint
          ? decisions.get(`${input.id}/${row.key}`)
          : undefined;
      if (decision?.action === 'exclude') {
        findings.push({
          severity: 'warning',
          code: 'row-excluded',
          message: decision.reason,
          resource: input.id,
          row: row.key,
        });
        continue;
      }
      if (
        (resource.format === 'image' ||
          resource.requireReview ||
          manifest.source.dataKind === 'official') &&
        !decision
      )
        findings.push({
          severity: 'review',
          code: 'row-confirmation-required',
          message:
            'Human confirmation of the original row/cells is required, regardless of OCR confidence',
          resource: input.id,
          row: row.key,
        });
      const cells = { ...row.cells };
      for (const [field, value] of Object.entries(decision?.cells ?? {})) {
        if (decision?.action !== 'correct' || !(field in cells))
          findings.push({
            severity: 'error',
            code: 'invalid-review-field',
            message:
              'Corrections must target existing extracted cells with action correct',
            resource: input.id,
            row: row.key,
            field,
          });
        else cells[field] = value;
      }
      try {
        const proposed = recordFromRow(resource, { ...row, cells });
        const parsed = importSchema.shape.records.parse([proposed])[0]!;
        parsed.locator = `${input.uri}#sha256=${input.hash}/${row.locator}${decision ? `/review-${objectHash(review).slice(0, 16)}` : ''}`;
        const key = canonical([
          parsed.type,
          parsed.competition ?? null,
          parsed.externalId ?? parsed.targetId,
        ]);
        const previous = origins.get(key);
        if (previous) {
          if (
            previous.resource === resource.id ||
            !['calendar/results', 'results/calendar'].includes(
              `${previous.kind}/${resource.kind}`,
            )
          )
            throw new CellError(
              'id',
              'Duplicate source record identity',
              'error',
            );
          const old = records[previous.index]!;
          if (old.type !== 'match' || parsed.type !== 'match')
            throw new CellError(
              'id',
              'Unexpected overlapping records',
              'error',
            );
          for (const field of [
            'stage',
            'group',
            'round',
            'home',
            'away',
          ] as const)
            if (
              field in parsed.data &&
              field in old.data &&
              !same(parsed.data[field], old.data[field])
            )
              throw new CellError(
                field,
                'Result is incompatible with its published calendar',
                'error',
              );
          const calendar = previous.kind === 'calendar' ? old : parsed,
            result = previous.kind === 'results' ? old : parsed;
          records[previous.index] = {
            ...result,
            data: { ...calendar.data, ...result.data },
            locator: `${calendar.locator} | ${result.locator}`,
          };
          findings.push({
            severity: 'information',
            code: 'calendar-result-merged',
            message:
              'Result updates the explicitly matched scheduled fixture; no new match identity',
            resource: input.id,
            row: row.key,
          });
        } else {
          origins.set(key, {
            index: records.length,
            kind: resource.kind,
            resource: resource.id,
          });
          records.push(parsed);
        }
      } catch (error) {
        const item =
          error instanceof CellError
            ? error
            : new CellError(
                'record',
                error instanceof z.ZodError
                  ? error.issues
                      .map((i) => `${i.path.join('.')}: ${i.message}`)
                      .join('; ')
                      .slice(0, 900)
                  : error instanceof Error
                    ? error.message
                    : 'Row could not be normalized',
                'error',
              );
        findings.push({
          severity: item.severity,
          code: 'normalization',
          message: item.message.slice(0, 1000),
          resource: input.id,
          row: row.key,
          field: item.field,
        });
      }
    }
  }
  const parsed = importSchema.safeParse({
    version: 1,
    organization: manifest.organization,
    source: manifest.source,
    observedAt,
    records,
    aliases: [],
  });
  if (!parsed.success)
    findings.push({
      severity: 'error',
      code: 'import-contract',
      message: parsed.error.issues
        .map((i) => `${i.path.join('.')}: ${i.message}`)
        .join('; ')
        .slice(0, 1000),
    });
  const file = parsed.success ? parsed.data : null;
  if (
    file &&
    Buffer.byteLength(`${JSON.stringify(file, null, 2)}\n`, 'utf8') >
      2 * 1024 * 1024
  )
    findings.push({
      severity: 'error',
      code: 'import-size-limit',
      message:
        'Normalized candidate exceeds the existing B02 CLI 2 MiB limit; split the reviewed scope',
    });
  if (file) sportingChecks(file, findings);
  return {
    version: 1 as const,
    fingerprint: extracted.fingerprint,
    reviewHash: objectHash(review ?? null),
    candidateHash: objectHash(file),
    file,
    findings,
    promotable:
      !!file &&
      !findings.some((f) => f.severity === 'error' || f.severity === 'review'),
  };
}
export type Normalized = ReturnType<typeof normalizeExtraction>;
export function reviewTemplate(extracted: Extracted): Review {
  return {
    version: 1,
    fingerprint: extracted.fingerprint,
    reviewer: 'REPLACE_WITH_REVIEWER',
    reviewedAt: new Date().toISOString(),
    decisions: [],
  };
}
