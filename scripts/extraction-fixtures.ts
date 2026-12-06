import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import sharp from 'sharp';
import {
  syntheticManifest,
  publicationRecords,
  calendarRows,
  calendarFields,
  extractionTeams,
} from '../src/adapters/extraction-synthetic';
import { writeJson } from '../src/modules/extraction/files';
import { resourceSchema } from '../src/modules/extraction/contracts';

const root = resolve('fixtures/extraction');
const csv = (rows: string[][]) =>
  rows
    .map((row) => row.map((v) => `"${v.replaceAll('"', '""')}"`).join(','))
    .join('\r\n') + '\r\n';
const escape = (v: string) =>
  v
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
const html = (rows: string[][]) =>
  `<!doctype html><meta charset="utf-8"><h1>Fuente sintética propia</h1><div><table><thead><tr>${rows[0]!.map((v) => `<th>${escape(v)}</th>`).join('')}</tr></thead><tbody>${rows
    .slice(1)
    .map(
      (row) => `<tr>${row.map((v) => `<td>${escape(v)}</td>`).join('')}</tr>`,
    )
    .join('')}</tbody></table></div>`;
const standingFields = [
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
];
for (const publication of [1, 2, 3] as const) {
  const path = resolve(root, 'scenario', `v${publication}`);
  await mkdir(path, { recursive: true });
  await writeJson(
    resolve(path, 'manifest.json'),
    syntheticManifest(publication),
  );
  const calendar = calendarRows.map((r) => [...r]);
  if (publication === 3) calendar[2]![5] = '20:30';
  const expected: Record<string, unknown> = {
    calendar: calendar.map((r) =>
      Object.fromEntries(calendarFields.map((f, i) => [f, r[i]])),
    ),
  };
  await writeFile(
    resolve(path, 'calendar.csv'),
    csv([calendarFields, ...calendar]),
  );
  if (publication === 1) {
    await writeJson(resolve(path, 'expected.json'), expected);
    continue;
  }
  const resultRows = [
    ['id', 'round', 'home', 'away', 'homeGoals', 'awayGoals', 'status'],
    [
      'm1',
      '1',
      'Atlético de la Alameda',
      'Union Mirador',
      publication === 2 ? '2' : '1',
      '1',
      'finished',
    ],
    ['m2', '1', 'AD Puente', 'Peña del Olivo', '~', '~', 'postponed'],
  ];
  await writeFile(resolve(path, 'results.csv'), csv(resultRows));
  expected.results = resultRows
    .slice(1)
    .map((r) => Object.fromEntries(resultRows[0]!.map((f, i) => [f, r[i]])));
  const first =
    publication === 2
      ? ['1', '1', '0', '0', '2', '1', '1', '3']
      : ['1', '0', '1', '0', '1', '1', '0', '1'];
  const second =
    publication === 2
      ? ['1', '0', '0', '1', '1', '2', '-1', '0']
      : ['1', '0', '1', '0', '1', '1', '0', '1'];
  const standings = extractionTeams.map((t, i) => [
    `tabla-${t.key}`,
    String(i + 1),
    t.name,
    ...(i === 0
      ? first
      : i === 1
        ? second
        : ['0', '0', '0', '0', '0', '0', '0', '0']),
  ]);
  await writeFile(
    resolve(path, 'standings.html'),
    html([standingFields, ...standings]),
  );
  expected.standings = standings.map((r) =>
    Object.fromEntries(standingFields.map((f, i) => [f, r[i]])),
  );
  const scorerRows = [
    ['id', 'rank', 'player', 'team', 'goals'],
    [
      'goleador-1',
      '1',
      'Aina Ejemplo',
      'Atlético de la Alameda',
      publication === 2 ? '2' : '1',
    ],
    [
      'goleador-2',
      publication === 2 ? '2' : '1',
      'Vera Ficticia',
      'Unión del Mirador',
      '1',
    ],
  ];
  await writeFile(resolve(path, 'scorers.csv'), csv(scorerRows));
  expected.scorers = scorerRows
    .slice(1)
    .map((r) => Object.fromEntries(scorerRows[0]!.map((f, i) => [f, r[i]])));
  expected.publications = publicationRecords(publication);
  await writeJson(
    resolve(path, 'publications.json'),
    publicationRecords(publication),
  );
  await writeJson(resolve(path, 'expected.json'), expected);
}
const samples = [
  {
    kind: 'calendar',
    fields: ['id', 'round', 'home', 'away', 'date', 'time'],
    widths: [80, 65, 430, 430, 180, 130],
    rows: calendarRows.map((r) => r.slice(0, 6)),
  },
  {
    kind: 'results',
    fields: ['id', 'round', 'home', 'away', 'homeGoals', 'awayGoals'],
    widths: [80, 65, 430, 430, 110, 110],
    rows: [
      ['m1', '1', extractionTeams[0]!.name, extractionTeams[1]!.name, '2', '1'],
      ['m2', '1', extractionTeams[2]!.name, extractionTeams[3]!.name, '0', '0'],
    ],
  },
  {
    kind: 'standings',
    fields: standingFields,
    widths: [180, 60, 440, 65, 65, 65, 65, 65, 65, 65, 65],
    rows: extractionTeams.map((t, i) => [
      `tabla-${t.key}`,
      String(i + 1),
      t.name,
      ...['2', '1', '0', '1', '3', '3', '0', '3'],
    ]),
  },
  {
    kind: 'scorers',
    fields: ['id', 'rank', 'player', 'team', 'goals'],
    widths: [150, 70, 430, 440, 100],
    rows: [
      ['goleador-1', '1', 'Aina Ejemplo', extractionTeams[0]!.name, '2'],
      [
        'goleador-2',
        '',
        'Alejandro de la Fuente del Olivar',
        extractionTeams[2]!.name,
        '1',
      ],
    ],
  },
];
const imageDirectory = resolve(root, 'images');
await mkdir(imageDirectory, { recursive: true });
const imageSamples = [];
for (const sample of samples) {
  const top = 84,
    rowHeight = 70,
    width = sample.widths.reduce((sum, v) => sum + v, 0) + 40,
    height = top + rowHeight * sample.rows.length + 20;
  let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="white"/><text x="20" y="30" font-size="20" font-family="Arial">SYNTHETIC OWN FIXTURE - ${sample.kind}</text>`;
  const columns = [];
  let left = 20;
  for (const [index, field] of sample.fields.entries()) {
    columns.push({ field, left, width: sample.widths[index]! });
    svg += `<text x="${left + 6}" y="64" font-family="Arial" font-size="16">${escape(field)}</text>`;
    for (const [rowIndex, row] of sample.rows.entries()) {
      const value = row[index] ?? '';
      // Deterministic two-line wrapping for long cells, preserving the expected original text.
      const limit = Math.floor(sample.widths[index]! / 12);
      const words = value.split(' '),
        lines = [''];
      for (const word of words) {
        if (lines.at(-1)!.length + word.length + 1 > limit && lines.at(-1))
          lines.push(word);
        else lines[lines.length - 1] = `${lines.at(-1)} ${word}`.trim();
      }
      lines.forEach((line, l) => {
        svg += `<text x="${left + 6}" y="${top + rowIndex * rowHeight + 27 + l * 25}" font-family="Arial" font-size="22">${escape(line)}</text>`;
      });
    }
    left += sample.widths[index]!;
  }
  svg += '</svg>';
  for (const variant of ['normal', 'low-resolution-jpeg'] as const) {
    const scale = variant === 'normal' ? 1 : 0.52;
    let image = sharp(Buffer.from(svg));
    if (variant !== 'normal')
      image = image
        .resize(Math.round(width * scale), Math.round(height * scale))
        .blur(0.5)
        .jpeg({ quality: 25 });
    else image = image.png();
    const filename = `${sample.kind}-${variant}.${variant === 'normal' ? 'png' : 'jpg'}`;
    await image.toFile(resolve(imageDirectory, filename));
    const resource = resourceSchema.parse({
      id: `${sample.kind}-${variant}`,
      uri: `fixture:images/${filename}`,
      path: filename,
      format: 'image',
      kind: sample.kind,
      grid: {
        top: top * scale,
        rowHeight: rowHeight * scale,
        rows: sample.rows.length,
        columns: columns.map((c) => ({
          ...c,
          left: c.left * scale,
          width: c.width * scale,
        })),
      },
      scope:
        syntheticManifest(2).resources.find((r) => r.kind === sample.kind)
          ?.scope ?? {},
      preprocessing: { scale: 2, grayscale: true },
    });
    imageSamples.push({
      filename,
      variant,
      resource,
      expected: sample.rows.map((row) =>
        Object.fromEntries(sample.fields.map((f, i) => [f, row[i] ?? ''])),
      ),
    });
  }
}
await writeJson(resolve(imageDirectory, 'expected.json'), imageSamples);
console.log(
  JSON.stringify({
    publications: 3,
    originalImages: imageSamples.length,
    directory: root,
  }),
);
