import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import {
  readManifest,
  readJson,
  objectHash,
  writeJson,
} from '../src/modules/extraction/files';
import { extractStructured } from '../src/modules/extraction/structured';

const results = [];
for (const publication of [1, 2, 3]) {
  const directory = resolve('fixtures/extraction/scenario', `v${publication}`);
  const manifest = await readManifest(resolve(directory, 'manifest.json'));
  const expected = (await readJson(
    resolve(directory, 'expected.json'),
  )) as Record<string, Record<string, unknown>[]>;
  for (const resource of manifest.resources) {
    const bytes = await readFile(resolve(directory, resource.path!)),
      start = performance.now();
    const rows = extractStructured(bytes, resource),
      milliseconds = performance.now() - start;
    const truth = expected[resource.id]!;
    const actual =
      resource.format === 'records-json'
        ? rows.map((r) => JSON.parse(r.cells.record!))
        : rows.map((r) => r.cells);
    const correctRecords = actual.filter(
      (r, i) => objectHash(r) === objectHash(truth[i]),
    ).length;
    const totalCells =
      resource.format === 'records-json'
        ? 0
        : truth.reduce((n, r) => n + Object.keys(r).length, 0);
    const correctCells =
      resource.format === 'records-json'
        ? 0
        : truth.reduce(
            (n, r, i) =>
              n +
              Object.entries(r).filter(
                ([field, value]) => actual[i]?.[field] === value,
              ).length,
            0,
          );
    assert.equal(correctRecords, truth.length);
    assert.equal(rows.length, truth.length);
    assert.equal(correctCells, totalCells);
    results.push({
      publication,
      resource: resource.id,
      format: resource.format,
      records: truth.length,
      correctRecords,
      totalCells,
      correctCells,
      milliseconds,
    });
  }
}
const total = {
  records: results.reduce((n, r) => n + r.records, 0),
  correctRecords: results.reduce((n, r) => n + r.correctRecords, 0),
  cells: results.reduce((n, r) => n + r.totalCells, 0),
  correctCells: results.reduce((n, r) => n + r.correctCells, 0),
  milliseconds: results.reduce((n, r) => n + r.milliseconds, 0),
};
await writeJson('docs/validation/b07/structured-benchmark.json', {
  dataKind: 'synthetic',
  definition:
    'Authored expected values before CSV/HTML serialization; strict extracted text equality. JSON exports counted as records, not cells. Normalization/database correctness tested separately.',
  total,
  results,
});
console.log(JSON.stringify(total));
