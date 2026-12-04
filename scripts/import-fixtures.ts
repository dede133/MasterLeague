import { mkdir, writeFile } from 'node:fs/promises';
import { adaptSyntheticFixtures } from '../src/adapters/local-synthetic';
import { createFixtures, fixtureId } from '../src/db/fixtures';
import { importSchema, type ImportFile } from '../src/modules/imports/contract';

const directory = 'fixtures/imports';
await mkdir(directory, { recursive: true });
const a = adaptSyntheticFixtures('demo-a');
const b = adaptSyntheticFixtures('demo-b');
const context = { externalId: fixtureId('liga-a') };
const patch = (records: unknown[], aliases: unknown[] = []): ImportFile =>
  importSchema.parse({
    version: 1,
    organization: { slug: a.organization.slug },
    source: a.source,
    observedAt: '2099-01-02T00:00:00Z',
    records,
    aliases,
  });
const match = (key: string, data: Record<string, unknown>) => ({
  type: 'match',
  externalId: fixtureId(key),
  competition: context,
  locator: `synthetic-update/${key}`,
  data,
});
const fixture = createFixtures();
const blueStanding = fixture.standingRows.find(
  (r) => r.participantId === fixture.matches[0]!.homeParticipantId,
)!;
const aliasEntry = fixture.entries.find(
  (r) =>
    r.competitionId === fixtureId('liga-a') &&
    r.teamId === fixtureId('a-team-1'),
)!;
const cases: Record<string, unknown> = {
  'initial-a': a,
  'initial-b': b,
  'bootstrap-a': adaptSyntheticFixtures('demo-a', true),
  'bootstrap-b': adaptSyntheticFixtures('demo-b', true),
  'round-update': patch([
    match('a-m3', {
      status: 'finished',
      result: { homeGoals: 1, awayGoals: 1 },
    }),
  ]),
  'score-correction': patch([
    match('a-m1', { result: { homeGoals: 1, awayGoals: 0 } }),
  ]),
  'schedule-change': patch([
    match('a-m1', { scheduledDate: '2099-11-04', scheduledTime: '22:15' }),
  ]),
  postponed: patch([match('a-m3', { status: 'postponed', result: null })]),
  'valid-zero': patch([
    match('a-m1', {
      status: 'finished',
      result: { homeGoals: 0, awayGoals: 0 },
    }),
  ]),
  'unknown-result': patch([match('a-m1', { status: 'pending', result: null })]),
  'explicit-clear': patch([
    match('a-m1', {
      status: 'pending',
      result: { $clear: true },
      scheduledTime: { $clear: true },
    }),
  ]),
  'team-alias': patch([
    {
      type: 'entry',
      externalId: aliasEntry.id,
      competition: context,
      locator: 'synthetic/entry-alias',
      data: { team: { name: '  ALIAS   AZUL DEMO  ' } },
    },
  ]),
  'ambiguous-alias': patch(
    [],
    [
      {
        competition: context,
        name: 'Alias ambiguo',
        team: { externalId: fixtureId('a-team-1') },
        locator: 'alias/1',
      },
      {
        competition: context,
        name: ' ALIAS AMBIGUO ',
        team: { externalId: fixtureId('a-team-2') },
        locator: 'alias/2',
      },
    ],
  ),
  'discrepant-standing': patch([
    {
      type: 'standing',
      externalId: blueStanding.id,
      competition: context,
      locator: 'synthetic/published-correction',
      data: { goalsFor: 7 },
    },
  ]),
  'unknown-reference': patch([
    match('a-m1', { round: { externalId: 'nonexistent-round' } }),
  ]),
  invalid: { ...a, version: 999 },
};
for (const [name, value] of Object.entries(cases))
  await writeFile(
    `${directory}/${name}.json`,
    JSON.stringify(value, null, 2) + '\n',
    'utf8',
  );
console.log(
  `Generated ${Object.keys(cases).length} own synthetic import examples. B01 fixtures remain unchanged.`,
);
