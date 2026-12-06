/** Fourth, authored validation league. All records flow through the existing B02 v1 contract. */
import { importSchema, type ImportFile } from '../modules/imports/contract';

const source = {
  key: 'league-validation-v1',
  name: 'Liga Laboratorio Norte · datos sintéticos',
  adapter: 'local-synthetic',
  adapterVersion: '1',
  uri: 'fixture:league-validation/v1',
  dataKind: 'synthetic',
  permission: 'synthetic',
} as const;
export function createLeagueValidation(update = false): ImportFile {
  const ref = (externalId: string) => ({ externalId });
  const records: unknown[] = [];
  const add = (
    type: string,
    externalId: string,
    locator: string,
    data: Record<string, unknown>,
    competition?: string,
  ) =>
    records.push({
      type,
      externalId,
      locator,
      ...(competition ? { competition: ref(competition) } : {}),
      data,
    });
  const season = 'spring-2027';
  const competition = 'football-eight';
  const stage = 'division-north';
  if (!update) {
    add('season', season, 'league/season', {
      slug: season,
      label: 'Primavera 2027',
      startsOn: '2027-02-01',
      endsOn: '2027-06-30',
    });
    add('season', 'autumn-2027', 'league/season/autumn', {
      slug: 'autumn-2027',
      label: 'Otoño 2027',
    });
    add('competition', competition, 'league/competition', {
      season: ref(season),
      slug: competition,
      name: 'Torneo de primavera',
      winPoints: 4,
      drawPoints: 2,
      lossPoints: 0,
      tieBreakers: ['wins', 'goalDifference', 'goalsFor'],
    });
    add(
      'division',
      'north',
      'league/division',
      { slug: 'north', name: 'Norte', order: 1 },
      competition,
    );
    add(
      'stage',
      stage,
      'league/stage',
      {
        division: ref('north'),
        name: 'División Norte',
        order: 1,
        kind: 'round_robin',
      },
      competition,
    );
    add('facility', 'harbor', 'league/facility', {
      name: 'Pabellón del Puerto',
    });
    add('pitch', 'court-a', 'league/pitch', {
      facility: ref('harbor'),
      name: 'Pista Azul',
    });
    for (let i = 1; i <= 8; i++) {
      add('team', `club-${i}`, `league/team/${i}`, {
        slug: `club-${i}`,
        name: [
          'Norte Estrella',
          'Puerto Unión',
          'Bahía Atlética',
          'Viento del Este',
          'Faro Sporting',
          'Costa Verde',
          'Marina Club',
          'Ola Roja',
        ][i - 1]!,
      });
      add(
        'entry',
        `entry-${i}`,
        `league/entry/${i}`,
        { team: ref(`club-${i}`) },
        competition,
      );
      add(
        'participant',
        `participant-${i}`,
        `league/participant/${i}`,
        { stage: ref(stage), entry: ref(`entry-${i}`), group: null },
        competition,
      );
    }
    for (let i = 1; i <= 4; i++)
      add(
        'round',
        `round-${i}`,
        `league/round/${i}`,
        { stage: ref(stage), label: `Jornada ${i}`, order: i },
        competition,
      );
    const fixtures = [
      [1, 2, 'finished', 2, 1],
      [3, 4, 'finished', 0, 0],
      [5, 6, 'pending'],
      [7, 8, 'pending'],
      [1, 3, 'postponed'],
      [2, 4, 'pending'],
      [5, 7, 'pending'],
      [6, 8, 'pending'],
    ] as const;
    fixtures.forEach(([home, away, status, hg, ag], index) =>
      add(
        'match',
        `match-${index + 1}`,
        `league/match/${index + 1}`,
        {
          stage: ref(stage),
          round: ref(`round-${Math.floor(index / 2) + 1}`),
          home: ref(`participant-${home}`),
          away: ref(`participant-${away}`),
          pitch: ref('court-a'),
          scheduledDate: `2027-03-${String(7 + Math.floor(index / 2) * 7).padStart(2, '0')}`,
          scheduledTime: '18:30',
          timezone: 'Europe/Madrid',
          status,
          ...(status === 'finished'
            ? { result: { homeGoals: hg, awayGoals: ag } }
            : {}),
        },
        competition,
      ),
    );
    add(
      'ranking',
      'published-table',
      'league/standings',
      {
        stage: ref(stage),
        group: null,
        kind: 'standings',
        throughRoundOrder: 1,
        publishedAt: '2027-03-14T12:00:00Z',
      },
      competition,
    );
    [
      [1, 1, 1, 0, 0, 2, 1, 4],
      [2, 1, 0, 1, 0, 0, 0, 2],
      [3, 1, 0, 1, 0, 0, 0, 2],
      [4, 1, 0, 0, 1, 1, 2, 0],
    ].forEach(([team, played, won, drawn, lost, gf, ga, points]) =>
      add(
        'standing',
        `standing-${team}`,
        `league/standing/${team}`,
        {
          stage: ref(stage),
          snapshot: ref('published-table'),
          participant: ref(`participant-${team}`),
          rank: team,
          played,
          won,
          drawn,
          lost,
          goalsFor: gf,
          goalsAgainst: ga,
          goalDifference: gf! - ga!,
          points,
        },
        competition,
      ),
    );
    add('document', 'competition-guide', 'league/document', {
      title: 'Protocolo de competición · ejemplo sintético',
      category: 'competition',
      href: '/examples/competicion.html',
      description: 'Documento local propio para validar la organización.',
    });
    add('organizationInfo', 'contact', 'league/contact', {
      description: 'Liga ficticia de validación, fútbol 8.',
      email: 'contacto@league-validation.example',
    });
  } else {
    add(
      'match',
      'match-3',
      'league/update/match-3',
      { status: 'finished', result: { homeGoals: 3, awayGoals: 2 } },
      competition,
    );
  }
  return importSchema.parse({
    version: 1,
    organization: update
      ? { slug: 'league-validation' }
      : {
          slug: 'league-validation',
          data: {
            name: 'Liga Laboratorio Norte',
            timezone: 'Europe/Madrid',
            locale: 'es',
            dataKind: 'synthetic',
            branding: { primaryColor: '#8437b1' },
          },
        },
    source,
    observedAt: update ? '2027-03-16T12:00:00Z' : '2027-03-15T12:00:00Z',
    records,
    aliases: [],
  });
}
