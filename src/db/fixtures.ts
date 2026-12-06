/** Own synthetic data only. Stable identifiers are confined to fixtures, not the domain. */
import { createHash } from 'node:crypto';
import * as s from './schema';
import {
  competitionInputSchema,
  type CompetitionInput,
  type Scope,
} from '../modules/competitions/contracts';
import {
  publishedStandingsSchema,
  type PublishedStandings,
} from '../modules/standings/compare';

type Row<T> = T & { id: string };
export const fixtureId = (key: string) => {
  const hex = createHash('sha256')
    .update(`football-synthetic-v1:${key}`)
    .digest('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
};

export function createFixtures() {
  const f = {
    organizations: [] as Row<typeof s.organizations.$inferInsert>[],
    seasons: [] as Row<typeof s.seasons.$inferInsert>[],
    competitions: [] as Row<typeof s.competitions.$inferInsert>[],
    divisions: [] as Row<typeof s.divisions.$inferInsert>[],
    stages: [] as Row<typeof s.stages.$inferInsert>[],
    groups: [] as Row<typeof s.groups.$inferInsert>[],
    teams: [] as Row<typeof s.teams.$inferInsert>[],
    entries: [] as Row<typeof s.entries.$inferInsert>[],
    stageEntries: [] as Row<typeof s.stageEntries.$inferInsert>[],
    facilities: [] as Row<typeof s.facilities.$inferInsert>[],
    pitches: [] as Row<typeof s.pitches.$inferInsert>[],
    sources: [] as Row<typeof s.sources.$inferInsert>[],
    importRuns: [] as Row<typeof s.importRuns.$inferInsert>[],
    evidence: [] as Row<typeof s.evidence.$inferInsert>[],
    rounds: [] as Row<typeof s.rounds.$inferInsert>[],
    matches: [] as Row<typeof s.matches.$inferInsert>[],
    byes: [] as Row<typeof s.byes.$inferInsert>[],
    pointAdjustments: [] as Row<typeof s.pointAdjustments.$inferInsert>[],
    rankingSnapshots: [] as Row<typeof s.rankingSnapshots.$inferInsert>[],
    standingRows: [] as Row<typeof s.standingRows.$inferInsert>[],
    scorerRows: [] as Row<typeof s.scorerRows.$inferInsert>[],
  };
  const evidenceFor = (
    org: string,
    key: string,
    original: Record<string, unknown> = {},
  ) => {
    const id = fixtureId(`evidence:${key}`);
    f.evidence.push({
      id,
      organizationId: org,
      importRunId: fixtureId(`run:${org}`),
      locator: key,
      original,
    });
    return id;
  };
  const addOrganization = (key: string, name: string) => {
    const id = fixtureId(key);
    f.organizations.push({
      id,
      slug: key,
      name,
      timezone: 'Europe/Madrid',
      locale: 'es',
      dataKind: 'synthetic',
      branding:
        key === 'demo-b'
          ? { primaryColor: '#314ca0' }
          : { primaryColor: '#166348' },
    });
    f.sources.push({
      id: fixtureId(`source:${id}`),
      organizationId: id,
      name: 'Fixtures propios — NO OFICIALES',
      adapter: 'synthetic-fixture',
      uri: 'fixture:src/db/fixtures.ts#v1',
      dataKind: 'synthetic',
      permission: 'synthetic',
    });
    f.importRuns.push({
      id: fixtureId(`run:${id}`),
      organizationId: id,
      sourceId: fixtureId(`source:${id}`),
      adapterVersion: '1',
      inputHash: null,
      observedAt: new Date('2099-01-01T00:00:00Z'),
      status: 'accepted',
    });
    f.facilities.push({
      id: fixtureId(`facility:${id}`),
      organizationId: id,
      name: `Instalación ficticia ${key}`,
    });
    f.pitches.push({
      id: fixtureId(`pitch:${id}`),
      organizationId: id,
      facilityId: fixtureId(`facility:${id}`),
      name: 'Campo demo',
    });
    return id;
  };
  const a = addOrganization('demo-a', 'Organización A · sintética');
  const b = addOrganization('demo-b', 'Organización B · sintética');
  const addSeason = (organizationId: string, key: string, label: string) => {
    const id = fixtureId(key);
    f.seasons.push({
      id,
      organizationId,
      slug: key,
      label,
      startsOn: null,
      endsOn: null,
    });
    return id;
  };
  const sa = addSeason(a, 'a-2099', '2099–2100 · sintética');
  const sb1 = addSeason(b, 'b-2098', '2098–2099 · sintética');
  const sb2 = addSeason(b, 'b-2099', '2099–2100 · sintética');
  const addCompetition = (
    organizationId: string,
    seasonId: string,
    key: string,
    name: string,
    points: [number, number, number],
    tieBreakers: CompetitionInput['rules']['tieBreakers'],
  ) => {
    const id = fixtureId(key);
    f.competitions.push({
      id,
      organizationId,
      seasonId,
      slug: key,
      name,
      winPoints: points[0],
      drawPoints: points[1],
      lossPoints: points[2],
      tieBreakers,
    });
    return id;
  };
  const ca = addCompetition(
    a,
    sa,
    'liga-a',
    'Liga A · sintética',
    [3, 1, 0],
    null,
  );
  const cb1 = addCompetition(
    b,
    sb1,
    'torneo-b',
    'Torneo B · sintético',
    [2, 1, 0],
    ['goalDifference', 'goalsFor'],
  );
  const cb2 = addCompetition(
    b,
    sb2,
    'liga-b',
    'Liga B · sintética',
    [4, 2, 0],
    ['wins', 'goalDifference'],
  );
  for (const [n, name] of [
    [1, 'División Roble'],
    [2, 'División Olmo'],
  ] as const)
    f.divisions.push({
      id: fixtureId(`a-div-${n}`),
      organizationId: a,
      competitionId: ca,
      slug: `division-${n}`,
      name,
      order: n,
    });
  const addStage = (
    organizationId: string,
    competitionId: string,
    key: string,
    name: string,
    order: number,
    kind: (typeof s.stages.$inferInsert)['kind'],
    divisionId: string | null = null,
  ) => {
    const id = fixtureId(key);
    f.stages.push({
      id,
      organizationId,
      competitionId,
      divisionId,
      name,
      order,
      kind,
    });
    return id;
  };
  const ad1 = addStage(
    a,
    ca,
    'a-stage-1',
    'Liga · Roble',
    1,
    'round_robin',
    fixtureId('a-div-1'),
  );
  const ad2 = addStage(
    a,
    ca,
    'a-stage-2',
    'Liga · Olmo',
    2,
    'round_robin',
    fixtureId('a-div-2'),
  );
  const bg = addStage(b, cb1, 'b-groups', 'Fase de grupos', 1, 'groups');
  const bk = addStage(b, cb1, 'b-knockout', 'Eliminatorias', 2, 'knockout');
  const bl = addStage(
    b,
    cb2,
    'b-league',
    'Liga de la segunda temporada',
    1,
    'round_robin',
  );
  for (const [n, name] of [
    [1, 'Grupo Norte'],
    [2, 'Grupo Sur'],
  ] as const)
    f.groups.push({
      id: fixtureId(`b-group-${n}`),
      organizationId: b,
      stageId: bg,
      name,
      order: n,
    });
  for (const [org, prefix, names] of [
    [
      a,
      'a',
      ['Azul demo', 'Verde demo', 'Rojo demo', 'Ocre demo', 'Violeta demo'],
    ],
    [b, 'b', ['Brisa demo', 'Marea demo', 'Duna demo', 'Faro demo']],
  ] as const) {
    names.forEach((name, i) =>
      f.teams.push({
        id: fixtureId(`${prefix}-team-${i + 1}`),
        organizationId: org,
        slug: `${prefix}-team-${i + 1}`,
        name,
      }),
    );
  }
  const register = (
    organizationId: string,
    competitionId: string,
    stageId: string,
    teamKey: string,
    groupId: string | null = null,
  ) => {
    const entryId = fixtureId(`entry:${competitionId}:${teamKey}`);
    if (!f.entries.some((e) => e.id === entryId))
      f.entries.push({
        id: entryId,
        organizationId,
        competitionId,
        teamId: fixtureId(teamKey),
      });
    const id = fixtureId(`participant:${stageId}:${teamKey}`);
    f.stageEntries.push({
      id,
      organizationId,
      competitionId,
      stageId,
      entryId,
      groupId,
    });
    return id;
  };
  const ap = [1, 2, 3].map((n) => register(a, ca, ad1, `a-team-${n}`));
  const ap2 = [4, 5].map((n) => register(a, ca, ad2, `a-team-${n}`));
  const bp = [1, 2, 3, 4].map((n) =>
    register(b, cb1, bg, `b-team-${n}`, fixtureId(`b-group-${n <= 2 ? 1 : 2}`)),
  );
  [1, 2, 3, 4].forEach((n) => register(b, cb1, bk, `b-team-${n}`));
  const bp2 = [1, 2, 3].map((n) => register(b, cb2, bl, `b-team-${n}`));
  const addRound = (organizationId: string, stageId: string, order: number) => {
    const id = fixtureId(`round:${stageId}:${order}`);
    f.rounds.push({
      id,
      organizationId,
      stageId,
      label: `Jornada ${order}`,
      order,
    });
    return id;
  };
  const ar = [1, 2, 3].map((n) => addRound(a, ad1, n));
  const ar2 = [1, 2].map((n) => addRound(a, ad2, n));
  const br = addRound(b, bg, 1);
  const bkr = addRound(b, bk, 1);
  const blr = [1, 2, 3].map((n) => addRound(b, bl, n));
  const addMatch = (
    organizationId: string,
    stageId: string,
    roundId: string,
    key: string,
    homeParticipantId: string | null,
    awayParticipantId: string | null,
    status: (typeof s.matches.$inferInsert)['status'],
    score: [number, number] | null,
    groupId: string | null = null,
    dated = false,
  ) => {
    const raw = { status, score, homeParticipantId, awayParticipantId };
    f.matches.push({
      id: fixtureId(key),
      organizationId,
      stageId,
      roundId,
      groupId,
      homeParticipantId,
      awayParticipantId,
      homeSlot: homeParticipantId ? null : 'Plaza pendiente',
      awaySlot: awayParticipantId ? null : 'Plaza pendiente',
      scheduledDate: dated ? '2099-11-02' : null,
      scheduledTime: dated ? '21:00:00' : null,
      dateRaw: dated ? '02/11/2099 21:00' : null,
      timezone: 'Europe/Madrid',
      pitchId: dated ? fixtureId(`pitch:${organizationId}`) : null,
      status,
      homeGoals: score?.[0] ?? null,
      awayGoals: score?.[1] ?? null,
      evidenceId: evidenceFor(organizationId, `${key}/schedule`, raw),
      resultEvidenceId: score
        ? evidenceFor(organizationId, `${key}/result`, { score })
        : null,
    });
  };
  addMatch(
    a,
    ad1,
    ar[0]!,
    'a-m1',
    ap[0]!,
    ap[1]!,
    'finished',
    [0, 0],
    null,
    true,
  );
  addMatch(a, ad1, ar[1]!, 'a-m2', ap[1]!, ap[2]!, 'finished', [2, 1]);
  addMatch(a, ad1, ar[2]!, 'a-m3', ap[2]!, ap[0]!, 'pending', null);
  addMatch(a, ad2, ar2[0]!, 'a-m4', ap2[0]!, ap2[1]!, 'finished', [1, 0]);
  addMatch(a, ad2, ar2[1]!, 'a-m5', ap2[1]!, ap2[0]!, 'postponed', null);
  addMatch(
    b,
    bg,
    br,
    'b-m1',
    bp[0]!,
    bp[1]!,
    'finished',
    [1, 0],
    fixtureId('b-group-1'),
  );
  addMatch(
    b,
    bg,
    br,
    'b-m2',
    bp[2]!,
    bp[3]!,
    'finished',
    [2, 2],
    fixtureId('b-group-2'),
  );
  addMatch(b, bk, bkr, 'b-m3', null, null, 'pending', null);
  addMatch(b, bl, blr[0]!, 'b-m4', bp2[0]!, bp2[1]!, 'finished', [0, 2]);
  addMatch(b, bl, blr[1]!, 'b-m5', bp2[1]!, bp2[2]!, 'postponed', null);
  addMatch(b, bl, blr[2]!, 'b-m6', bp2[2]!, bp2[0]!, 'cancelled', null);
  const addBye = (
    organizationId: string,
    stageId: string,
    roundId: string,
    participantId: string,
    key: string,
  ) =>
    f.byes.push({
      id: fixtureId(key),
      organizationId,
      stageId,
      roundId,
      participantId,
      groupId: null,
      evidenceId: evidenceFor(organizationId, `${key}/bye`, { participantId }),
    });
  [ap[2]!, ap[0]!, ap[1]!].forEach((p, i) =>
    addBye(a, ad1, ar[i]!, p, `a-bye-${i}`),
  );
  [bp2[2]!, bp2[0]!, bp2[1]!].forEach((p, i) =>
    addBye(b, bl, blr[i]!, p, `b-bye-${i}`),
  );
  f.pointAdjustments.push({
    id: fixtureId('a-adjustment'),
    organizationId: a,
    stageId: ad1,
    participantId: ap[1]!,
    points: -1,
    reason: 'Ajuste ficticio documentado para probar el dominio',
    effectiveRoundOrder: 2,
    evidenceId: evidenceFor(a, 'a-adjustment', { points: -1 }),
  });
  const standingsId = fixtureId('a-standings');
  const scorersId = fixtureId('a-scorers');
  for (const [id, kind] of [
    [standingsId, 'standings'],
    [scorersId, 'scorers'],
  ] as const)
    f.rankingSnapshots.push({
      id,
      kind,
      organizationId: a,
      stageId: ad1,
      groupId: null,
      throughRoundOrder: 2,
      publishedAt: null,
      evidenceId: evidenceFor(a, `${kind}/snapshot`, { dataKind: 'synthetic' }),
    });
  // Published synthetic source deliberately differs in Azul's GF (1 versus calculated 0).
  for (const row of [
    {
      participantId: ap[1]!,
      rank: 1,
      played: 2,
      won: 1,
      drawn: 1,
      lost: 0,
      goalsFor: 2,
      goalsAgainst: 1,
      goalDifference: 1,
      points: 3,
    },
    {
      participantId: ap[0]!,
      rank: 2,
      played: 1,
      won: 0,
      drawn: 1,
      lost: 0,
      goalsFor: 1,
      goalsAgainst: 0,
      goalDifference: 0,
      points: 1,
    },
    {
      participantId: ap[2]!,
      rank: 3,
      played: 1,
      won: 0,
      drawn: 0,
      lost: 1,
      goalsFor: 1,
      goalsAgainst: 2,
      goalDifference: -1,
      points: 0,
    },
  ])
    f.standingRows.push({
      ...row,
      id: fixtureId(`standing:${row.participantId}`),
      organizationId: a,
      stageId: ad1,
      snapshotId: standingsId,
      evidenceId: evidenceFor(a, `standings/${row.participantId}`, row),
    });
  for (const [i, p] of [ap[1]!, ap[2]!].entries())
    f.scorerRows.push({
      id: fixtureId(`scorer:${i}`),
      organizationId: a,
      stageId: ad1,
      snapshotId: scorersId,
      participantId: p,
      displayName: `Goleador ficticio ${i + 1}`,
      sourcePlayerKey: `synthetic-player-${i + 1}`,
      rank: 1,
      goals: 1,
      evidenceId: evidenceFor(a, `scorers/${i}`, {
        goals: 1,
        note: 'Ranking acumulado; no acredita eventos o partidos individuales',
      }),
    });
  for (const run of f.importRuns) {
    run.inputHash = createHash('sha256')
      .update(
        JSON.stringify(
          Object.fromEntries(
            Object.entries(f)
              .filter(([key]) => key !== 'importRuns')
              .map(([key, rows]) => [
                key,
                rows.filter(
                  (row) =>
                    ('organizationId' in row ? row.organizationId : row.id) ===
                    run.organizationId,
                ),
              ]),
          ),
        ),
      )
      .digest('hex');
  }
  return f;
}
export type Fixtures = ReturnType<typeof createFixtures>;

export function fixtureScope(
  f: Fixtures,
  stageId: string,
  groupId: string | null = null,
): Scope {
  const stage = f.stages.find((s) => s.id === stageId);
  if (!stage) throw new Error('Unknown fixture stage');
  return {
    organizationId: stage.organizationId,
    competitionId: stage.competitionId,
    stageId,
    groupId,
  };
}

export function fixtureCompetition(
  f: Fixtures,
  stageId: string,
  groupId: string | null = null,
  throughRoundOrder: number | null = null,
): CompetitionInput {
  const scope = fixtureScope(f, stageId, groupId);
  const competition = f.competitions.find((c) => c.id === scope.competitionId)!;
  const participants = f.stageEntries
    .filter((p) => p.stageId === stageId && (p.groupId ?? null) === groupId)
    .map((p) => ({
      ...scope,
      id: p.id,
      teamId: f.entries.find((e) => e.id === p.entryId)!.teamId,
    }));
  return competitionInputSchema.parse({
    scope,
    dataKind: 'synthetic',
    throughRoundOrder,
    rules: {
      points: {
        win: competition.winPoints,
        draw: competition.drawPoints,
        loss: competition.lossPoints,
      },
      tieBreakers: competition.tieBreakers ?? null,
    },
    participants,
    rounds: f.rounds
      .filter((r) => r.stageId === stageId)
      .map((r) => ({
        organizationId: r.organizationId,
        competitionId: scope.competitionId,
        stageId,
        id: r.id,
        order: r.order,
      })),
    matches: f.matches
      .filter((m) => m.stageId === stageId && (m.groupId ?? null) === groupId)
      .map((m) => ({
        ...scope,
        id: m.id,
        roundId: m.roundId,
        homeParticipantId: m.homeParticipantId ?? null,
        awayParticipantId: m.awayParticipantId ?? null,
        status: m.status,
        homeGoals: m.homeGoals ?? null,
        awayGoals: m.awayGoals ?? null,
      })),
    byes: f.byes
      .filter((b) => b.stageId === stageId && (b.groupId ?? null) === groupId)
      .map((b) => ({
        ...scope,
        id: b.id,
        roundId: b.roundId,
        participantId: b.participantId,
      })),
    adjustments: f.pointAdjustments
      .filter((a) => participants.some((p) => p.id === a.participantId))
      .map((a) => ({
        ...scope,
        id: a.id,
        participantId: a.participantId,
        points: a.points,
        reason: a.reason,
        evidenceId: a.evidenceId,
        effectiveRoundOrder: a.effectiveRoundOrder,
      })),
  });
}

export function fixturePublishedStandings(
  f: Fixtures,
  snapshotId: string,
): PublishedStandings {
  const snapshot = f.rankingSnapshots.find(
    (s) => s.id === snapshotId && s.kind === 'standings',
  );
  if (!snapshot) throw new Error('Unknown standings snapshot');
  return publishedStandingsSchema.parse({
    kind: 'published',
    dataKind: 'synthetic',
    scope: fixtureScope(f, snapshot.stageId, snapshot.groupId ?? null),
    throughRoundOrder: snapshot.throughRoundOrder ?? null,
    rows: f.standingRows
      .filter((r) => r.snapshotId === snapshotId)
      .map((r) => ({
        participantId: r.participantId,
        rank: r.rank ?? null,
        played: r.played ?? null,
        won: r.won ?? null,
        drawn: r.drawn ?? null,
        lost: r.lost ?? null,
        goalsFor: r.goalsFor ?? null,
        goalsAgainst: r.goalsAgainst ?? null,
        goalDifference: r.goalDifference ?? null,
        points: r.points ?? null,
      })),
  });
}
