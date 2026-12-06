/** Original scenario for B07, deliberately isolated from A/B/Parque. Never imported by product readers. */
import { manifestSchema, type Manifest } from '../modules/extraction/contracts';
import type { ImportRecord } from '../modules/imports/contract';

const ref = (externalId: string) => ({ externalId });
export const extractionTeams = [
  { key: 'alameda', name: 'Atlético de la Alameda', alias: 'Atletico Alameda' },
  { key: 'mirador', name: 'Unión del Mirador', alias: 'Union Mirador' },
  {
    key: 'puente',
    name: 'Asociación Deportiva del Puente Largo',
    alias: 'AD Puente',
  },
  { key: 'olivo', name: 'Peña del Olivo', alias: 'Pena Olivo' },
];
export const calendarRows = [
  [
    'm1',
    '1',
    'Atletico Alameda',
    'Unión del Mirador',
    '10/12/2026',
    '18:00',
    'Principal',
    'pending',
  ],
  [
    'm2',
    '1',
    'Asociación Deportiva del Puente Largo',
    'Peña del Olivo',
    '10/12/2026',
    '19:00',
    'Principal',
    'pending',
  ],
  [
    'm3',
    '2',
    'Unión del Mirador',
    'Asociación Deportiva del Puente Largo',
    '17/12/2026',
    '',
    '',
    'pending',
  ],
  [
    'm4',
    '2',
    'Peña del Olivo',
    'Atlético de la Alameda',
    '17/12/2026',
    '20:00',
    'Principal',
    'pending',
  ],
];
export const calendarFields = [
  'id',
  'round',
  'home',
  'away',
  'date',
  'time',
  'pitch',
  'status',
];
export function syntheticManifest(
  publication: 1 | 2 | 3,
  slug = 'extraccion-demo',
): Manifest {
  const records: unknown[] = [];
  const add = (
    type: string,
    key: string,
    data: Record<string, unknown>,
    scoped = false,
  ) =>
    records.push({
      type,
      externalId: key,
      locator: `configuration/${type}/${key}`,
      ...(scoped ? { competition: ref('torneo') } : {}),
      data,
    });
  add('season', 'temporada', {
    slug: '2026-27',
    label: '2026/27 · ensayo sintético',
  });
  add('competition', 'torneo', {
    season: ref('temporada'),
    slug: 'torneo',
    name: 'Torneo de extracción · sintético',
    winPoints: 3,
    drawPoints: 1,
    lossPoints: 0,
    tieBreakers: ['goalDifference', 'goalsFor'],
  });
  add(
    'division',
    'division',
    { slug: 'prueba', name: 'División de prueba', order: 1 },
    true,
  );
  add(
    'stage',
    'fase',
    {
      division: ref('division'),
      name: 'Liga de prueba',
      order: 1,
      kind: 'round_robin',
    },
    true,
  );
  add('facility', 'instalacion', { name: 'Recinto ficticio del ensayo' });
  add('pitch', 'principal', {
    facility: ref('instalacion'),
    name: 'Principal',
  });
  for (const team of extractionTeams) {
    add('team', team.key, { slug: team.key, name: team.name });
    add('entry', team.key, { team: ref(team.key) }, true);
    add(
      'participant',
      team.key,
      { stage: ref('fase'), entry: ref(team.key), group: null },
      true,
    );
  }
  for (const order of [1, 2])
    add(
      'round',
      `j${order}`,
      { stage: ref('fase'), label: `Jornada ${order}`, order },
      true,
    );
  if (publication >= 2)
    for (const [key, kind] of [
      ['tabla-1', 'standings'],
      ['goles-1', 'scorers'],
    ])
      add(
        'ranking',
        key!,
        {
          stage: ref('fase'),
          group: null,
          kind,
          throughRoundOrder: 1,
          publishedAt:
            publication === 2 ? '2026-12-11T12:00:00Z' : '2026-12-12T12:00:00Z',
        },
        true,
      );
  const scope = {
    competition: ref('torneo'),
    stage: ref('fase'),
    group: null,
    timezone: 'Europe/Madrid',
    dateFormat: 'dmy',
    rounds: { '1': ref('j1'), '2': ref('j2') },
    pitches: { Principal: ref('principal') },
    teams: extractionTeams.map((t) => ({
      names: [t.name, t.alias],
      participant: ref(t.key),
      team: ref(t.key),
    })),
    matches: calendarRows.map((row) => ({
      key: row[0],
      round: row[1],
      home: row[2],
      away: row[3],
    })),
  };
  return manifestSchema.parse({
    version: 1,
    adapter: 'local',
    organization: {
      slug,
      data: {
        name: 'Ensayo B07 · datos sintéticos',
        timezone: 'Europe/Madrid',
        locale: 'es',
        dataKind: 'synthetic',
      },
    },
    source: {
      key: 'ensayo-b07',
      name: 'Publicaciones sintéticas originales B07',
      adapter: 'local-extraction-synthetic',
      adapterVersion: 'b07-1',
      uri: 'fixture:fixtures/extraction/scenario',
      dataKind: 'synthetic',
      permission: 'synthetic',
    },
    bootstrap: records,
    resources: [
      {
        id: 'calendar',
        uri: 'fixture:scenario/calendar.csv',
        path: 'calendar.csv',
        format: 'csv',
        kind: 'calendar',
        columns: Object.fromEntries(calendarFields.map((f) => [f, f])),
        scope,
      },
      ...(publication >= 2
        ? [
            {
              id: 'results',
              uri: 'fixture:scenario/results.csv',
              path: 'results.csv',
              format: 'csv',
              kind: 'results',
              columns: Object.fromEntries(
                [
                  'id',
                  'round',
                  'home',
                  'away',
                  'homeGoals',
                  'awayGoals',
                  'status',
                ].map((f) => [f, f]),
              ),
              scope,
            },
            {
              id: 'standings',
              uri: 'fixture:scenario/standings.html',
              path: 'standings.html',
              format: 'html-table',
              kind: 'standings',
              columns: Object.fromEntries(
                [
                  'id',
                  'rank',
                  'team',
                  'played',
                  'won',
                  'drawn',
                  'lost',
                  'goalsFor',
                  'goalsAgainst',
                  'goalDifference',
                  'points',
                ].map((f) => [f, f]),
              ),
              scope: { ...scope, snapshot: ref('tabla-1') },
            },
            {
              id: 'scorers',
              uri: 'fixture:scenario/scorers.csv',
              path: 'scorers.csv',
              format: 'csv',
              kind: 'scorers',
              columns: Object.fromEntries(
                ['id', 'rank', 'player', 'team', 'goals'].map((f) => [f, f]),
              ),
              scope: { ...scope, snapshot: ref('goles-1') },
            },
            {
              id: 'publications',
              uri: 'fixture:scenario/publications.json',
              path: 'publications.json',
              format: 'records-json',
              kind: 'records',
            },
          ]
        : []),
    ],
  });
}
export function publicationRecords(publication: 2 | 3): ImportRecord[] {
  const common = {
    season: ref('temporada'),
    publishedAt: '2026-12-11T12:00:00Z',
  };
  return [
    {
      type: 'document',
      externalId: 'reglamento',
      locator: 'export/document',
      data: {
        ...common,
        title: 'Normativa sintética de extracción',
        category: 'disciplinary',
        href: '/examples/disciplina.html',
        version: publication === 2 ? '1' : '2 · corrección propia',
      },
    },
    {
      type: 'bulletin',
      externalId: 'comunicado',
      locator: 'export/committee',
      data: {
        ...common,
        title: 'Comunicado del ensayo',
        kind: 'announcement',
        body: 'Información completamente ficticia. Sin efectos deportivos.',
        document: ref('reglamento'),
      },
    },
    {
      type: 'sanction',
      externalId: 'aviso',
      competition: ref('torneo'),
      locator: 'export/sanction',
      data: {
        ...common,
        team: ref('alameda'),
        round: ref('j1'),
        kind: 'Advertencia sintética',
        description: 'Ejemplo propio; sin ajustes de puntos.',
        document: ref('reglamento'),
      },
    },
    {
      type: 'recognition',
      externalId: 'reconocimiento',
      competition: ref('torneo'),
      locator: 'export/recognition',
      data: {
        ...common,
        rankingName: 'Reconocimiento publicado · ensayo',
        playerName: 'Vera Ficticia',
        team: ref('mirador'),
      },
    },
    {
      type: 'organizationInfo',
      externalId: 'contacto',
      locator: 'export/contact',
      data: {
        description: 'Organización aislada para validar actualizaciones B07.',
        email: 'ensayo@futbol.example',
      },
    },
  ];
}
