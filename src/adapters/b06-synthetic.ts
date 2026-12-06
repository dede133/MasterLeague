/** Own B06 extension. Keeps B05's deterministic sporting fixture available for regression tests. */
import { calculateStandings } from '../modules/standings/calculate';
import { createRepresentativeDemo } from './representative-synthetic';
import { importSchema, type ImportFile } from '../modules/imports/contract';

export function createB06OrganizationExample(
  slug: 'demo-a' | 'demo-b',
): ImportFile {
  return importSchema.parse({
    version: 1,
    organization: { slug },
    source: {
      key: 'b06-own-example',
      name: 'Información sintética propia',
      adapter: 'b06-synthetic',
      adapterVersion: '1',
      uri: `fixture:b06/${slug}`,
      dataKind: 'synthetic',
      permission: 'synthetic',
    },
    observedAt: '2026-12-05T10:00:00Z',
    records: [
      {
        type: 'document',
        externalId: 'disciplina',
        locator: 'documentos/1',
        data: {
          title: `Normativa propia de ${slug}`,
          category: 'disciplinary',
          href: '/examples/disciplina.html',
        },
      },
      ...(slug === 'demo-b'
        ? [
            {
              type: 'organizationInfo',
              externalId: 'contacto',
              locator: 'informacion',
              data: {
                description:
                  'Otra organización sintética, con contacto opcional.',
                email: 'oficina@demo-b.example',
              },
            },
          ]
        : []),
    ],
  });
}

export function createB06Demo(): ImportFile {
  const file = createRepresentativeDemo().file;
  const ref = (externalId: string) => ({ externalId });
  const records: unknown[] = file.records.map((r) => {
    if (r.type === 'stage' && r.externalId === 'copa-grupos')
      return {
        ...r,
        data: {
          ...r.data,
          qualification:
            'Los cuatro equipos de cada grupo acceden a cuartos de final en esta demostraci?n. Orden según las reglas configuradas; no se asignan plazas automáticamente.',
        },
      };
    if (r.type === 'match' && r.externalId && /^copa-[AB]-/.test(r.externalId))
      return {
        ...r,
        data: {
          ...r.data,
          scheduledDate: `2026-11-${10 + Number(r.externalId!.split('-')[2]) * 7}`,
          status: 'finished',
          result: { homeGoals: 2, awayGoals: 1 },
        },
      };
    if (r.type === 'match' && r.externalId?.startsWith('copa-sf-'))
      return {
        ...r,
        data: {
          ...r.data,
          tie: ref(`sf-${r.externalId.endsWith('0') ? 'a' : 'b'}`),
          leg: 1,
          homeSlot: r.externalId.endsWith('0')
            ? 'Ganador cuartos A'
            : 'Ganador cuartos C',
          awaySlot: r.externalId.endsWith('0')
            ? 'Ganador cuartos B'
            : 'Ganador cuartos D',
        },
      };
    return r;
  });
  const add = (
    type: string,
    key: string,
    data: Record<string, unknown>,
    competition?: string,
  ) =>
    records.push({
      type,
      externalId: key,
      locator: `b06/${type}/${key}`,
      ...(competition ? { competition: ref(competition) } : {}),
      data,
    });
  const publication = {
    season: ref('2026-27'),
    publishedAt: '2026-12-02T12:00:00Z',
  };
  add(
    'round',
    'copa-cuartos',
    { stage: ref('copa-cruces'), label: 'Cuartos de final', order: 0 + 1 },
    'copa',
  );
  // Existing semifinal identity is retained; only its configured presentation order changes.
  const semifinal = records.find(
    (r) => (r as { externalId?: string }).externalId === 'copa-semifinal',
  ) as { data: Record<string, unknown> };
  semifinal.data.order = 2;
  add(
    'round',
    'copa-final',
    { stage: ref('copa-cruces'), label: 'Final', order: 3 },
    'copa',
  );
  for (let n = 1; n <= 8; n++)
    add(
      'participant',
      `ko-${n}`,
      {
        stage: ref('copa-cruces'),
        entry: ref(`segunda-club-${n}`),
        group: null,
      },
      'copa',
    );
  add(
    'tie',
    'qf-a',
    {
      stage: ref('copa-cruces'),
      round: ref('copa-cuartos'),
      label: 'Cruce de ida y vuelta',
      order: 1,
      expectedMatches: 2,
      winner: ref('ko-1'),
    },
    'copa',
  );
  add(
    'tie',
    'qf-b',
    {
      stage: ref('copa-cruces'),
      round: ref('copa-cuartos'),
      label: 'Cruce decidido por penaltis',
      order: 2,
      expectedMatches: 1,
      winner: ref('ko-3'),
    },
    'copa',
  );
  add(
    'tie',
    'qf-c',
    {
      stage: ref('copa-cruces'),
      round: ref('copa-cuartos'),
      label: 'Cruce aplazado',
      order: 3,
      expectedMatches: 1,
    },
    'copa',
  );
  add(
    'tie',
    'qf-d',
    {
      stage: ref('copa-cruces'),
      round: ref('copa-cuartos'),
      label: 'Cruce pendiente',
      order: 4,
      expectedMatches: 1,
    },
    'copa',
  );
  for (const [key, round, label, order] of [
    ['sf-a', 'copa-semifinal', 'Semifinal A', 1],
    ['sf-b', 'copa-semifinal', 'Semifinal B', 2],
    ['final', 'copa-final', 'Final de Copa', 1],
  ] as const)
    add(
      'tie',
      key,
      {
        stage: ref('copa-cruces'),
        round: ref(round),
        label,
        order,
        expectedMatches: 1,
      },
      'copa',
    );
  for (const [key, tie, leg, home, away, status, goals] of [
    ['qfa-ida', 'qf-a', 1, 1, 2, 'finished', [2, 1]],
    ['qfa-vuelta', 'qf-a', 2, 2, 1, 'finished', [0, 0]],
    ['qfb', 'qf-b', 1, 3, 4, 'finished', [1, 1]],
    ['qfc', 'qf-c', 1, 5, 6, 'postponed', null],
    ['qfd', 'qf-d', 1, 7, 8, 'pending', null],
  ] as const)
    add(
      'match',
      key,
      {
        stage: ref('copa-cruces'),
        round: ref('copa-cuartos'),
        tie: ref(tie),
        leg,
        home: ref(`ko-${home}`),
        away: ref(`ko-${away}`),
        status,
        scheduledDate: leg === 1 ? '2026-12-03' : '2026-12-04',
        scheduledTime: '19:30',
        timezone: 'Europe/Madrid',
        pitch: ref('olivar'),
        result: goals ? { homeGoals: goals[0], awayGoals: goals[1] } : null,
        ...(key === 'qfb' ? { homePenalties: 4, awayPenalties: 3 } : {}),
      },
      'copa',
    );
  add(
    'match',
    'copa-final',
    {
      stage: ref('copa-cruces'),
      round: ref('copa-final'),
      tie: ref('final'),
      leg: 1,
      homeSlot: 'Ganador semifinal A',
      awaySlot: 'Ganador semifinal B',
      timezone: 'Europe/Madrid',
      status: 'pending',
    },
    'copa',
  );
  for (const [key, title, category] of [
    [
      'competicion',
      'Reglamento de competición · ejemplo propio',
      'competition',
    ],
    ['disciplina', 'Reglamento disciplinario · ejemplo propio', 'disciplinary'],
    ['copa', 'Normativa específica de Copa · ejemplo propio', 'specific'],
    ['resolucion', 'Resolución de ejemplo del comité', 'information'],
  ])
    add(
      'document',
      key!,
      {
        ...publication,
        title,
        category,
        version: '1 · sintética',
        description:
          'Documento HTML original para probar la consulta. Sin validez oficial.',
        href: `/examples/${key}.html`,
      },
      key === 'copa' ? 'copa' : undefined,
    );
  add('bulletin', 'general', {
    ...publication,
    title: 'Comité de la demostración',
    kind: 'general',
    body: 'Información ficticia del comité. Las publicaciones de este portal de prueba no tienen efectos deportivos.',
  });
  add(
    'bulletin',
    'comunicado',
    {
      ...publication,
      title: 'Comunicado de calendario de Copa',
      kind: 'announcement',
      body: 'Ejemplo propio: los horarios no publicados continúan pendientes.',
      document: ref('copa'),
    },
    'copa',
  );
  add('bulletin', 'resolucion', {
    ...publication,
    title: 'Resolución sintética 01',
    kind: 'resolution',
    body: 'Amonestación de ejemplo. No conlleva ajuste de puntos.',
    document: ref('resolucion'),
  });
  add(
    'sanction',
    'aviso-copa',
    {
      ...publication,
      round: ref('copa-j1'),
      team: ref('segunda-club-1'),
      kind: 'Amonestación de ejemplo',
      description: 'Advertencia ficticia por retraso. Sin deducción de puntos.',
      status: 'Publicada',
      document: ref('resolucion'),
    },
    'copa',
  );
  add(
    'sanction',
    'aviso-liga',
    {
      ...publication,
      team: ref('segunda-club-2'),
      playerName: 'Alex Ficticio',
      kind: 'Suspensión de ejemplo',
      description:
        'Escenario sintético de suspensión individual. Sin ajuste de clasificación.',
      status: 'Cumplida',
      document: ref('resolucion'),
    },
    'liga',
  );
  add('sanction', 'aviso-general', {
    ...publication,
    kind: 'Aviso general de ejemplo',
    description: 'Registro sin equipo, jugador, jornada ni estado publicados.',
  });
  add(
    'recognition',
    'mvp',
    {
      ...publication,
      rankingName: 'Reconocimiento MVP · sintético',
      playerName: 'Aina Ejemplo',
      team: ref('segunda-club-1'),
    },
    'copa',
  );
  add(
    'recognition',
    'porteros',
    {
      ...publication,
      rankingName: 'Porteros destacados · publicación sintética',
      playerName: 'Nil Ficticio',
      team: ref('segunda-club-3'),
      rank: 1,
      value: '2',
      unit: 'reconocimientos publicados',
    },
    'copa',
  );
  add('organizationInfo', 'contacto', {
    description: 'Organización ficticia para demostrar competiciones amateur.',
    contact: 'Oficina de demostración (ficticia)',
    email: 'contacto@liga-del-parque.example',
    phone: '+00 000 000 000',
    address: 'Dirección ficticia: Paseo del Ejemplo, s/n',
    website: 'https://liga-del-parque.example',
    hours: 'Horario ficticio: lunes, 18:00–20:00',
    links: [
      { label: 'Información de ejemplo', href: '/examples/informacion.html' },
    ],
  });
  const parsed = importSchema.parse({ ...file, records });
  for (const group of ['A', 'B']) {
    const scope = {
      organizationId: 'demo',
      competitionId: 'copa',
      stageId: 'copa-grupos',
      groupId: `copa-${group}`,
    };
    const participantRecords = parsed.records.filter(
      (r) =>
        r.type === 'participant' &&
        r.data.group &&
        'externalId' in r.data.group &&
        r.data.group.externalId === scope.groupId,
    );
    const calculated = calculateStandings({
      scope,
      dataKind: 'synthetic',
      throughRoundOrder: 3,
      rules: {
        points: { win: 3, draw: 1, loss: 0 },
        tieBreakers: ['goalDifference', 'goalsFor'],
      },
      participants: participantRecords.map((r) => ({
        ...scope,
        id: r.externalId!,
        teamId: r.externalId!,
      })),
      rounds: [1, 2, 3].map((n) => ({
        organizationId: 'demo',
        competitionId: 'copa',
        stageId: scope.stageId,
        id: `copa-j${n}`,
        order: n,
      })),
      matches: parsed.records
        .filter(
          (r) =>
            r.type === 'match' && r.externalId?.startsWith(`copa-${group}-`),
        )
        .map((r) => {
          if (r.type !== 'match') throw new Error('Expected match');
          const d = r.data;
          return {
            ...scope,
            id: r.externalId!,
            roundId: (d.round as { externalId: string }).externalId,
            homeParticipantId: (d.home as { externalId: string }).externalId,
            awayParticipantId: (d.away as { externalId: string }).externalId,
            status: 'finished',
            homeGoals: 2,
            awayGoals: 1,
          };
        }),
      byes: [],
      adjustments: [],
    });
    add(
      'ranking',
      `copa-tabla-${group}`,
      {
        stage: ref('copa-grupos'),
        group: ref(`copa-${group}`),
        kind: 'standings',
        throughRoundOrder: 3,
        publishedAt: publication.publishedAt,
      },
      'copa',
    );
    for (const row of calculated.rows) {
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
      const values = {
        rank,
        played,
        won,
        drawn,
        lost,
        goalsFor,
        goalsAgainst,
        goalDifference,
        points,
      };
      add(
        'standing',
        `copa-${group}-${participantId}`,
        {
          stage: ref('copa-grupos'),
          snapshot: ref(`copa-tabla-${group}`),
          participant: ref(participantId),
          ...values,
        },
        'copa',
      );
    }
  }
  return importSchema.parse({
    ...file,
    source: { ...file.source, adapterVersion: '3' },
    observedAt: '2026-12-05T10:00:00Z',
    records,
  });
}
