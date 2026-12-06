import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';

const server = 'http://127.0.0.1:3001';
const data = JSON.parse(
  await readFile('docs/validation/b06/data-integrity.json', 'utf8'),
);
const results = [];
for (const path of Object.values(data.routes).flat()) {
  const response = await fetch(`${server}${path}`);
  const html = await response.text();
  assert.equal(response.status, 200, path);
  assert(html.includes('Liga del Parque'), path);
  results.push({ path, status: response.status });
}
await writeFile(
  'docs/validation/b06/production-smoke.json',
  `${JSON.stringify({ server, results }, null, 2)}\n`,
);
console.log(JSON.stringify(results, null, 2));
