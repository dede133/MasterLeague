import { createB06Demo } from '../src/adapters/b06-synthetic';
import { writeFile } from 'node:fs/promises';
import { format, resolveConfig } from 'prettier';
import { createRepresentativeDemo } from '../src/adapters/representative-synthetic';

const { leagues } = createRepresentativeDemo();
const file = createB06Demo();
const path = 'fixtures/imports/representative.json';
await writeFile(
  path,
  await format(JSON.stringify(file), {
    ...(await resolveConfig(path)),
    filepath: path,
  }),
);
console.log(
  JSON.stringify(
    {
      records: file.records.length,
      divisions: leagues.map((league) => ({
        stage: league.scope.stageId,
        teams: league.participants.length,
        rounds: league.rounds.length,
        matches: league.matches.length,
        byes: league.byes.length,
        finished: league.matches.filter((m) => m.status === 'finished').length,
      })),
    },
    null,
    2,
  ),
);
