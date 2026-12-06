/** Own, deterministic demonstration. No source extraction and no runtime UI fixtures. */
import { importSchema, type EntityType } from '../modules/imports/contract';
import type { CompetitionInput } from '../modules/competitions/contracts';
import { calculateStandings } from '../modules/standings/calculate';

export const representativeSlug = 'liga-del-parque';
const secondNames = [
  'Atlético Albor',
  'Unión Mirador',
  'Racing del Puente',
  'Sporting Ladera',
  'Deportivo Cauce',
  'Talleres del Norte',
  'Barrio Estación',
  'Peña del Olivo',
  'Club Horizonte',
  'Cantera del Sur',
  'Asociación Deportiva Altos del Molino',
];
const firstNames = [
  'Unión Alameda',
  'Atlético Lucero',
  'Racing del Bosque',
  'Deportivo Azahar',
  'Sporting Vega',
  'Club Valleverde',
  'Peña del Andén',
  'Círculo del Río',
];
const thirdNames = [
  'Atlético Linde',
  'Unión de la Plazuela',
  'Racing Almena',
  'Deportivo Prado',
  'Sporting Umbral',
  'Club Las Eras',
  'Peña del Sauce',
  'Juventud del Paseo',
];

/** Circle method, one null slot for odd counts; return leg reverses every pairing. */
export function roundRobin(teamKeys: string[]) {
  const wheel: (string | null)[] = [...teamKeys];
  if (wheel.length % 2) wheel.push(null);
  const first: [string | null, string | null][][] = [];
  for (let r = 0; r < wheel.length - 1; r++) {
    first.push(
      Array.from({ length: wheel.length / 2 }, (_, i) => {
        const pair: [string | null, string | null] = [
          wheel[i]!,
          wheel[wheel.length - 1 - i]!,
        ];
        return r % 2
          ? ([pair[1], pair[0]] as [string | null, string | null])
          : pair;
      }),
    );
    wheel.splice(1, 0, wheel.pop()!);
  }
  return [
    ...first,
    ...first.map((round) =>
      round.map(
        ([home, away]) => [away, home] as [string | null, string | null],
      ),
    ),
  ];
}

export function createRepresentativeDemo() {
  const records: unknown[] = [];
  const leagues: CompetitionInput[] = [];
  const ref = (externalId: string) => ({ externalId });
  const add = (
    type: EntityType,
    key: string,
    data: Record<string, unknown>,
    competition?: string,
  ) => {
    records.push({
      type,
      externalId: key,
      locator: `v1/${type}/${key}`,
      ...(competition ? { competition: ref(competition) } : {}),
      data,
    });
  };
  const date = (round: number) =>
    new Date(Date.UTC(2026, 9, 4 + (round - 1) * 7)).toISOString().slice(0, 10);
  add('season', '2026-27', {
    slug: '2026-27',
    label: '2026/27',
    startsOn: '2026-10-04',
    endsOn: '2027-05-30',
  });
  add('facility', 'parque', { name: 'Complejo del Parque' });
  add('pitch', 'olivar', { facility: ref('parque'), name: 'Campo Olivar' });
  add('pitch', 'ribera', { facility: ref('parque'), name: 'Campo Ribera' });
  add('competition', 'liga', {
    season: ref('2026-27'),
    slug: 'liga',
    name: 'Liga de fútbol 7',
    winPoints: 3,
    drawPoints: 1,
    lossPoints: 0,
    tieBreakers: ['goalDifference', 'goalsFor'],
  });

  for (const [divisionIndex, [key, name, names]] of (
    [
      ['primera', 'Primera División', firstNames],
      ['segunda', 'Segunda División', secondNames],
      ['tercera', 'Tercera División', thirdNames],
    ] as const
  ).entries()) {
    add('division', key, { slug: key, name, order: divisionIndex + 1 }, 'liga');
    add(
      'stage',
      key,
      {
        division: ref(key),
        name: 'Liga regular',
        kind: 'round_robin',
        order: divisionIndex + 1,
      },
      'liga',
    );
    const scope = {
      organizationId: representativeSlug,
      competitionId: 'liga',
      stageId: key,
      groupId: null,
    };
    const keys = names.map((teamName, i) => {
      const team = `${key}-club-${i + 1}`;
      add('team', team, { slug: team, name: teamName });
      add('entry', team, { team: ref(team) }, 'liga');
      add(
        'participant',
        team,
        { stage: ref(key), entry: ref(team), group: null },
        'liga',
      );
      return team;
    });
    const input: CompetitionInput = {
      scope,
      dataKind: 'synthetic',
      rules: {
        points: { win: 3, draw: 1, loss: 0 },
        tieBreakers: ['goalDifference', 'goalsFor'],
      },
      throughRoundOrder: 9,
      participants: keys.map((id) => ({ ...scope, id, teamId: id })),
      rounds: [],
      matches: [],
      byes: [],
      adjustments: [],
    };
    for (const [r, pairs] of roundRobin(keys).entries()) {
      const order = r + 1;
      const round = `${key}-j${order}`;
      add(
        'round',
        round,
        { stage: ref(key), label: `Jornada ${order}`, order },
        'liga',
      );
      input.rounds.push({
        organizationId: representativeSlug,
        competitionId: 'liga',
        stageId: key,
        id: round,
        order,
      });
      let slot = 0;
      for (const [home, away] of pairs) {
        if (!home || !away) {
          const participant = home ?? away!;
          add(
            'bye',
            `${round}-descanso`,
            {
              stage: ref(key),
              round: ref(round),
              participant: ref(participant),
              group: null,
            },
            'liga',
          );
          input.byes.push({
            ...scope,
            id: `${round}-descanso`,
            roundId: round,
            participantId: participant,
          });
          continue;
        }
        const id = `${round}-p${++slot}`;
        const postponed =
          key === 'segunda' &&
          [
            [7, 2],
            [8, 4],
            [9, 1],
          ].some(([j, s]) => j === order && s === slot);
        const status = postponed
          ? 'postponed'
          : order <= 9
            ? 'finished'
            : 'pending';
        const homeGoals =
          status === 'finished'
            ? order === 1 && slot === 1
              ? 0
              : (r * 7 + slot * 3 + divisionIndex) % 6
            : null;
        const awayGoals =
          status === 'finished'
            ? order === 1 && slot === 1
              ? 0
              : (r * 11 + slot * 2 + divisionIndex) % 5
            : null;
        const scheduledDate =
          postponed || (order === 12 && slot === 2) ? null : date(order);
        const scheduledTime =
          postponed || (order >= 10 && slot === 4)
            ? null
            : `${18 + Math.floor((slot - 1) / 2)}:${slot % 2 ? '00' : '30'}:00`;
        add(
          'match',
          id,
          {
            stage: ref(key),
            group: null,
            round: ref(round),
            home: ref(home),
            away: ref(away),
            homeSlot: null,
            awaySlot: null,
            scheduledDate,
            scheduledTime,
            timezone: 'Europe/Madrid',
            dateRaw: scheduledDate
              ? `${scheduledDate} ${scheduledTime ?? ''}`.trim()
              : null,
            pitch:
              order >= 10 && slot % 3 === 0
                ? null
                : ref(slot % 2 ? 'olivar' : 'ribera'),
            status,
            result: status === 'finished' ? { homeGoals, awayGoals } : null,
          },
          'liga',
        );
        input.matches.push({
          ...scope,
          id,
          roundId: round,
          homeParticipantId: home,
          awayParticipantId: away,
          status,
          homeGoals,
          awayGoals,
        });
      }
    }
    const standings = calculateStandings(input);
    const snapshot = `${key}-tabla-j9`;
    add(
      'ranking',
      snapshot,
      {
        stage: ref(key),
        group: null,
        kind: 'standings',
        throughRoundOrder: 9,
        publishedAt: '2026-11-30T12:00:00Z',
      },
      'liga',
    );
    for (const row of standings.rows) {
      const {
        participantId,
        rank,
        played,
        won,
        drawn,
        lost,
        goalsFor,
        goalsAgainst,
        goalDifference,
        points,
      } = row;
      add(
        'standing',
        `${snapshot}-${participantId}`,
        {
          stage: ref(key),
          snapshot: ref(snapshot),
          participant: ref(participantId),
          rank,
          played,
          won,
          drawn,
          lost,
          goalsFor,
          goalsAgainst,
          goalDifference,
          points,
        },
        'liga',
      );
    }
    const scorerSnapshot = `${key}-goles-j9`;
    add(
      'ranking',
      scorerSnapshot,
      {
        stage: ref(key),
        group: null,
        kind: 'scorers',
        throughRoundOrder: 9,
        publishedAt:
          key === 'tercera' ? '2026-11-30T11:00:00Z' : '2026-11-30T12:00:00Z',
      },
      'liga',
    );
    const scorers = standings.rows
      .flatMap((row, i) => {
        const goals = [
          Math.ceil(row.goalsFor / 2),
          Math.floor(row.goalsFor / 3),
        ];
        goals.push(row.goalsFor - goals[0]! - goals[1]!);
        return goals.map((count, j) => ({
          participant: row.participantId,
          goals: count,
          displayName:
            j === 0 && i < 2
              ? 'Álex Cerezo'
              : j === 0 && i === 2
                ? 'Alejandro de la Fuente del Olivar'
                : `${['Álex', 'Nico', 'Dani'][j]} ${['Lomas', 'Cerezo', 'Arce', 'Niebla', 'Saucedo', 'Linar', 'Olmeda', 'Abedul', 'Aliseda', 'Vallejo', 'Acebo'][i]}`,
          key: `${key}-goleador-${i}-${j}`,
        }));
      })
      .sort((a, b) => b.goals - a.goals);
    for (const scorer of scorers) {
      const rank = scorers.findIndex((s) => s.goals === scorer.goals) + 1;
      add(
        'scorer',
        scorer.key,
        {
          stage: ref(key),
          snapshot: ref(scorerSnapshot),
          participant: ref(scorer.participant),
          displayName: scorer.displayName,
          sourcePlayerKey: scorer.key,
          rank: key === 'segunda' && scorer === scorers.at(-1) ? null : rank,
          goals: scorer.goals,
        },
        'liga',
      );
    }
    // A later partial publication retains sporting positions from its complete predecessor.
    // The old snapshot remains intact; missing players are not treated as having zero goals.
    if (key === 'tercera') {
      const partialSnapshot = `${key}-seleccion-goles-j9`;
      add(
        'ranking',
        partialSnapshot,
        {
          stage: ref(key),
          group: null,
          kind: 'scorers',
          throughRoundOrder: 9,
          publishedAt: '2026-11-30T12:00:00Z',
        },
        'liga',
      );
      const included = new Set(
        standings.rows.slice(0, 6).map((r) => r.participantId),
      );
      for (const scorer of scorers.filter(
        (s) => included.has(s.participant) && !s.key.endsWith('-2'),
      )) {
        add(
          'scorer',
          `${scorer.key}-seleccion`,
          {
            stage: ref(key),
            snapshot: ref(partialSnapshot),
            participant: ref(scorer.participant),
            displayName: scorer.displayName,
            sourcePlayerKey: scorer.key,
            rank: scorers.findIndex((s) => s.goals === scorer.goals) + 1,
            goals: scorer.goals,
          },
          'liga',
        );
      }
    }
    leagues.push(input);
  }

  add('competition', 'copa', {
    season: ref('2026-27'),
    slug: 'copa',
    name: 'Copa del Parque',
    winPoints: 3,
    drawPoints: 1,
    lossPoints: 0,
    tieBreakers: ['goalDifference', 'goalsFor'],
  });
  add(
    'stage',
    'copa-grupos',
    { division: null, name: 'Fase de grupos', kind: 'groups', order: 1 },
    'copa',
  );
  add(
    'stage',
    'copa-cruces',
    { division: null, name: 'Eliminatorias', kind: 'knockout', order: 2 },
    'copa',
  );
  for (const group of ['A', 'B']) {
    add(
      'group',
      `copa-${group}`,
      {
        stage: ref('copa-grupos'),
        name: `Grupo ${group}`,
        order: group === 'A' ? 1 : 2,
      },
      'copa',
    );
    const keys = Array.from(
      { length: 4 },
      (_, i) => `segunda-club-${i + (group === 'A' ? 1 : 5)}`,
    );
    for (const team of keys) {
      add('entry', team, { team: ref(team) }, 'copa');
      add(
        'participant',
        team,
        {
          stage: ref('copa-grupos'),
          entry: ref(team),
          group: ref(`copa-${group}`),
        },
        'copa',
      );
    }
    for (const [r, pairs] of roundRobin(keys).slice(0, 3).entries()) {
      const round = `copa-j${r + 1}`;
      if (group === 'A')
        add(
          'round',
          round,
          {
            stage: ref('copa-grupos'),
            label: `Jornada ${r + 1}`,
            order: r + 1,
          },
          'copa',
        );
      pairs.forEach(([home, away], i) =>
        add(
          'match',
          `copa-${group}-${r}-${i}`,
          {
            stage: ref('copa-grupos'),
            group: ref(`copa-${group}`),
            round: ref(round),
            home: ref(home!),
            away: ref(away!),
            scheduledDate: `2026-12-${String(12 + r * 7).padStart(2, '0')}`,
            scheduledTime: i ? null : '18:30:00',
            timezone: 'Europe/Madrid',
            pitch: i ? null : ref('olivar'),
            status: 'pending',
            result: null,
          },
          'copa',
        ),
      );
    }
  }
  add(
    'round',
    'copa-semifinal',
    { stage: ref('copa-cruces'), label: 'Semifinales', order: 1 },
    'copa',
  );
  for (let i = 0; i < 2; i++)
    add(
      'match',
      `copa-sf-${i}`,
      {
        stage: ref('copa-cruces'),
        group: null,
        round: ref('copa-semifinal'),
        home: null,
        away: null,
        homeSlot: `1.º Grupo ${i ? 'B' : 'A'}`,
        awaySlot: `2.º Grupo ${i ? 'A' : 'B'}`,
        scheduledDate: null,
        scheduledTime: null,
        timezone: 'Europe/Madrid',
        pitch: null,
        status: 'pending',
        result: null,
      },
      'copa',
    );

  const file = importSchema.parse({
    version: 1,
    organization: {
      slug: representativeSlug,
      data: {
        name: 'Liga del Parque',
        timezone: 'Europe/Madrid',
        locale: 'es',
        dataKind: 'synthetic',
        branding: { primaryColor: '#146447' },
      },
    },
    source: {
      key: 'representative-v1',
      name: 'Demostración propia · calendario y resultados generados',
      adapter: 'representative-synthetic',
      adapterVersion: '2',
      uri: 'fixture:src/adapters/representative-synthetic.ts#v1',
      dataKind: 'synthetic',
      permission: 'synthetic',
    },
    observedAt: '2026-11-30T12:00:00Z',
    records,
    aliases: [],
  });
  return { file, leagues };
}
