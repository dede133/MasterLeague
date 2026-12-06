import { afterEach, describe, expect, it, vi } from 'vitest';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve, join, relative } from 'node:path';
import { createServer } from 'node:http';
import { manifestSchema, resourceSchema, type Extracted } from './contracts';
import { digest, objectHash, writeJson, loadJob, withJobLock } from './files';
import { csvRows, decode, discoverHtml, extractStructured } from './structured';
import { normalizeExtraction } from './normalize';
import { checkJob, extractJob, normalizeJob, discoverJob } from './pipeline';
import { robotsAllows, assertPermission } from './acquire';
import {
  syntheticManifest,
  calendarRows,
  calendarFields,
} from '../../adapters/extraction-synthetic';
import {
  createEstadiManifest,
  guardEstadi,
} from '../../adapters/estadi-atletisme';
import { createB06Demo } from '../../adapters/b06-synthetic';
import { adaptSyntheticFixtures } from '../../adapters/local-synthetic';

const directories: string[] = [];
async function temporary() {
  const path = await mkdtemp(join(tmpdir(), 'football-extraction-'));
  directories.push(path);
  return path;
}
afterEach(async () => {
  vi.unstubAllGlobals();
  for (const dir of directories.splice(0))
    if (dir.startsWith(join(tmpdir(), 'football-extraction-')))
      await rm(dir, { recursive: true, force: true });
});
const csv = resourceSchema.parse({
  id: 'table',
  uri: 'fixture:table',
  format: 'csv',
  kind: 'records',
  recordType: 'document',
  columns: { id: 'ID', title: 'Title', href: 'URL' },
  defaults: { category: 'information' },
});
const bytes = (value: string) => Buffer.from(value);
function authoredRaw(manifest = syntheticManifest(1)): Extracted {
  return {
    version: 1,
    manifestHash: objectHash(manifest),
    fingerprint: digest('authored-unit-input'),
    findings: [],
    resources: [
      {
        id: 'calendar',
        uri: 'fixture:calendar',
        hash: digest('calendar'),
        rows: calendarRows.map((r, i) => ({
          key: String(i + 1),
          cells: Object.fromEntries(
            calendarFields.map((f, index) => [f, r[index]!]),
          ),
          locator: `csv/row-${i + 2}`,
        })),
        milliseconds: 0,
        reused: false,
      },
    ],
  };
}
async function localDocument() {
  const directory = await temporary();
  const manifest = manifestSchema.parse({
    version: 1,
    adapter: 'local',
    organization: {
      slug: 'fixture',
      data: {
        name: 'Ficticia',
        dataKind: 'synthetic',
        timezone: 'Europe/Madrid',
        locale: 'es',
      },
    },
    source: {
      key: 'fixture',
      name: 'Original sintético',
      adapter: 'local',
      uri: 'fixture:local',
      dataKind: 'synthetic',
      permission: 'synthetic',
    },
    resources: [{ ...csv, path: 'input.csv' }],
  });
  await writeFile(
    resolve(directory, 'input.csv'),
    'ID,Title,URL\na,Own document,/examples/competicion.html\n',
  );
  const path = resolve(directory, 'manifest.json'),
    job = resolve(directory, 'job');
  await writeJson(path, manifest);
  return { directory, manifest, path, job };
}
describe('deterministic resource extraction', () => {
  it('parses quoted CSV, embedded newlines, delimiters and explicit empty cells without coercion', () => {
    expect(csvRows('a;b;c\r\n"Long; name";"a""b";\r\n', ';')).toEqual([
      ['a', 'b', 'c'],
      ['Long; name', 'a"b', ''],
    ]);
    expect(csvRows('a,b\n"one\ntwo",3')).toEqual([
      ['a', 'b'],
      ['one\ntwo', '3'],
    ]);
    expect(() => csvRows('a,b\n"broken,2')).toThrow('Unclosed');
    expect(() => csvRows('a,b\n"text"junk,2')).toThrow();
    expect(() => extractStructured(bytes('ID,Title,URL\na,b\n'), csv)).toThrow(
      'Incomplete',
    );
  });
  it('decodes UTF-8 BOM, Windows-1252 and rejects corrupt UTF-8', () => {
    expect(decode(Buffer.from([0xef, 0xbb, 0xbf, 0x41]), 'utf-8')).toBe('A');
    expect(decode(Buffer.from([0x50, 0x65, 0xf1, 0x61]), 'windows-1252')).toBe(
      'Peña',
    );
    expect(() => decode(Buffer.from([0xff]), 'utf-8')).toThrow();
  });
  it('finds HTML tables by headers despite wrappers, reordering and entities; rejects structure ambiguity', () => {
    const resource = resourceSchema.parse({ ...csv, format: 'html-table' });
    const table =
      '<table><tr><th>URL</th><th> TITLE </th><th>ID</th></tr><tr><td>/examples/copa.html</td><td>Peña &amp; Unión&nbsp;Club</td><td>a</td></tr></table>';
    expect(
      extractStructured(
        bytes(
          `<section><table><tr><td>Other</td></tr></table><article>${table}</article></section>`,
        ),
        resource,
      )[0]?.cells.title,
    ).toBe('Peña & Unión Club');
    expect(() => extractStructured(bytes(table + table), resource)).toThrow(
      'found 2',
    );
    expect(() =>
      extractStructured(
        bytes(table.replace('<td>a</td>', '<td colspan="2">a</td>')),
        resource,
      ),
    ).toThrow('Merged');
    expect(() =>
      extractStructured(bytes(table.replace('TITLE', 'CHANGED')), resource),
    ).toThrow('found 0');
  });
  it('discovers links and sheet/image references without fetching or granting permission', () => {
    const result = discoverHtml(
      '<img src="../table.jpg" alt="Resultados"><a href="rules.pdf">Reglas</a><iframe src="https://docs.google.com/spreadsheets/d/e/test/pubhtml"></iframe><a href="javascript:bad()">bad</a>',
      'https://example.test/football/results',
    );
    expect(result).toHaveLength(3);
    expect(result.every((r) => r.permission === 'unverified')).toBe(true);
    expect(result[0]?.uri).toBe('https://example.test/table.jpg');
    expect(result.some((r) => r.type === 'sheet')).toBe(true);
    expect(
      discoverHtml(
        '<iframe src="https://www.google.com/maps/embed"></iframe>',
        'https://example.test',
      )[0]?.type,
    ).toBe('embed');
  });
  it('detects malformed scores/dates, unknown teams and conflicting calendar associations without fuzzy repairs', () => {
    const manifest = syntheticManifest(1),
      raw = authoredRaw(manifest);
    raw.resources[0]!.rows[0]!.cells.date = '31/02/2026';
    expect(
      normalizeExtraction(manifest, raw, '2026-12-05T12:00:00Z').findings.some(
        (f) => f.field === 'date',
      ),
    ).toBe(true);
    raw.resources[0]!.rows[0]!.cells.date = '10/12';
    expect(
      normalizeExtraction(manifest, raw, '2026-12-05T12:00:00Z').promotable,
    ).toBe(false);
    raw.resources[0]!.rows[0]!.cells.home = 'Atletico Alamed';
    expect(
      normalizeExtraction(manifest, raw, '2026-12-05T12:00:00Z').findings.some(
        (f) => f.message.includes('0 explicit'),
      ),
    ).toBe(true);
    const resultManifest = syntheticManifest(2),
      result = authoredRaw(resultManifest);
    result.resources[0]!.id = 'results';
    result.resources[0]!.rows = [
      {
        key: '1',
        locator: 'row-1',
        cells: {
          id: 'm1',
          round: '1',
          home: 'Atletico Alameda',
          away: 'Union Mirador',
          status: 'finished',
          score: '2 ? 1',
        },
      },
    ];
    expect(
      normalizeExtraction(
        resultManifest,
        result,
        '2026-12-05T12:00:00Z',
      ).findings.some((f) => f.field === 'score'),
    ).toBe(true);
    result.resources[0]!.rows[0]!.cells.score = '0–0';
    expect(
      normalizeExtraction(
        resultManifest,
        result,
        '2026-12-05T12:00:00Z',
      ).file?.records.find((r) => r.type === 'match')?.data,
    ).toMatchObject({ result: { homeGoals: 0, awayGoals: 0 } });
    result.resources[0]!.rows[0]!.cells.id = 'm99';
    expect(
      normalizeExtraction(resultManifest, result, '2026-12-05T12:00:00Z')
        .promotable,
    ).toBe(false);
  });
  it('keeps homonymous or ambiguous aliases blocking, preserves originals and rejects duplicated rows', () => {
    const manifest = syntheticManifest(1),
      raw = authoredRaw(manifest);
    manifest.resources[0]!.scope.teams[1]!.names.push('Atletico Alameda');
    expect(
      normalizeExtraction(manifest, raw, '2026-12-05T12:00:00Z').findings.some(
        (f) => f.message.includes('2 explicit'),
      ),
    ).toBe(true);
    const duplicate = authoredRaw();
    duplicate.resources[0]!.rows.push(duplicate.resources[0]!.rows[0]!);
    expect(
      normalizeExtraction(
        syntheticManifest(1),
        duplicate,
        '2026-12-05T12:00:00Z',
      ).findings.some((f) => f.message.includes('Duplicate')),
    ).toBe(true);
  });
  it('does not pretend to identify a plausible but wrong numeric result without corroborating evidence', () => {
    const manifest = syntheticManifest(2),
      raw = authoredRaw(manifest);
    manifest.resources = [
      manifest.resources.find((r) => r.kind === 'results')!,
    ];
    manifest.resources[0]!.requireReview = true;
    raw.resources[0]!.id = 'results';
    raw.resources[0]!.rows = [
      {
        key: '1',
        locator: 'synthetic-hypothesis/row-1',
        cells: {
          id: 'm1',
          round: '1',
          home: 'Atletico Alameda',
          away: 'Union Mirador',
          status: 'finished',
          homeGoals: '9',
          awayGoals: '1',
        },
      },
    ];
    const result = normalizeExtraction(manifest, raw, '2026-12-05T12:00:00Z');
    expect(result.findings.filter((f) => f.code === 'normalization')).toEqual(
      [],
    );
    expect(result.promotable).toBe(false); // The universal row-review gate, not a guessed score correction.
    expect(
      result.file?.records.find((r) => r.type === 'match')?.data,
    ).toMatchObject({ result: { homeGoals: 9, awayGoals: 1 } });
  });
  it('requires per-row review even for high-confidence OCR, binds corrections to fingerprints and permits explicit exclusion', () => {
    const manifest = syntheticManifest(1),
      raw = authoredRaw();
    manifest.resources[0]!.requireReview = true;
    expect(
      normalizeExtraction(manifest, raw, '2026-12-05T12:00:00Z').promotable,
    ).toBe(false);
    const review = {
      version: 1 as const,
      fingerprint: raw.fingerprint,
      reviewer: 'Synthetic unit reviewer',
      reviewedAt: '2026-12-05T12:00:00Z',
      decisions: raw.resources[0]!.rows.map((r) => ({
        resource: 'calendar',
        row: r.key,
        action: 'confirm' as const,
        reason: 'Own authored synthetic row checked',
      })),
    };
    expect(
      normalizeExtraction(manifest, raw, '2026-12-05T12:00:00Z', review)
        .promotable,
    ).toBe(true);
    expect(
      normalizeExtraction(manifest, raw, '2026-12-05T12:00:00Z', {
        ...review,
        fingerprint: digest('stale'),
      }).promotable,
    ).toBe(false);
  });
  it('handles every B02/B06 entity in authorized structured record exports without altering their data', () => {
    for (const file of [createB06Demo(), adaptSyntheticFixtures('demo-a')]) {
      const resource = resourceSchema.parse({
        id: 'export',
        uri: 'fixture:export.json',
        format: 'records-json',
        kind: 'records',
      });
      const rows = extractStructured(
        bytes(JSON.stringify(file.records)),
        resource,
      );
      const manifest = manifestSchema.parse({
        version: 1,
        adapter: 'local',
        organization: file.organization,
        source: file.source,
        resources: [resource],
      });
      const result = normalizeExtraction(
        manifest,
        {
          version: 1,
          manifestHash: objectHash(manifest),
          fingerprint: digest('export'),
          findings: [],
          resources: [
            {
              id: 'export',
              uri: resource.uri,
              hash: digest('records'),
              rows,
              reused: false,
              milliseconds: 0,
            },
          ],
        },
        file.observedAt,
      );
      expect(result.file?.records.map((r) => r.data)).toEqual(
        file.records.map((r) => r.data),
      );
      expect(result.promotable).toBe(true);
    }
  });
});

describe('resource lifecycle and cache', () => {
  it('reuses unchanged bytes and same bytes at a changed URL; re-extracts content modified at the same URL', async () => {
    const f = await localDocument();
    await checkJob(f.path, f.job);
    expect((await extractJob(f.path, f.job)).resources[0]?.reused).toBe(false);
    const first = await normalizeJob(f.path, f.job);
    await checkJob(f.path, f.job);
    expect((await extractJob(f.path, f.job)).resources[0]?.reused).toBe(true);
    expect((await normalizeJob(f.path, f.job)).candidateHash).toBe(
      first.candidateHash,
    );
    expect((await loadJob(f.job)).extractionRuns).toBe(1);
    f.manifest.resources[0]!.uri = 'fixture:renamed-url.csv';
    await writeJson(f.path, f.manifest);
    await expect(extractJob(f.path, f.job)).rejects.toThrow('Manifest changed');
    await checkJob(f.path, f.job);
    expect((await extractJob(f.path, f.job)).resources[0]?.reused).toBe(true);
    await writeFile(
      resolve(f.directory, 'input.csv'),
      'ID,Title,URL\na,Changed own document,/examples/competicion.html\n',
    );
    await checkJob(f.path, f.job);
    expect((await extractJob(f.path, f.job)).resources[0]?.reused).toBe(false);
    expect((await loadJob(f.job)).extractionRuns).toBe(2);
    expect((await normalizeJob(f.path, f.job)).candidateHash).not.toBe(
      first.candidateHash,
    );
  });
  it('retains the prior hash on failure, blocks stale candidates and does not normalize empty broken resources', async () => {
    const f = await localDocument();
    await checkJob(f.path, f.job);
    await extractJob(f.path, f.job);
    await normalizeJob(f.path, f.job);
    const hash = (await loadJob(f.job)).resources.table!.hash;
    await rm(resolve(f.directory, 'input.csv'));
    expect(await checkJob(f.path, f.job)).toHaveLength(1);
    expect((await loadJob(f.job)).resources.table!.hash).toBe(hash);
    await expect(normalizeJob(f.path, f.job)).rejects.toThrow(
      'changed or failed',
    );
    await writeFile(resolve(f.directory, 'input.csv'), 'ID,Title,URL\n');
    await checkJob(f.path, f.job);
    expect((await extractJob(f.path, f.job)).findings[0]?.severity).toBe(
      'error',
    );
  });
  it('rejects altered raw evidence, invalid UTF-8, concurrent locks and local path escapes', async () => {
    const f = await localDocument();
    await checkJob(f.path, f.job);
    const raw = await extractJob(f.path, f.job);
    raw.resources[0]!.rows[0]!.cells.title = 'tampered';
    await writeJson(resolve(f.job, 'extracted.json'), raw);
    await expect(normalizeJob(f.path, f.job)).rejects.toThrow(
      'artifact changed',
    );
    await withJobLock(f.job, async () => {
      await expect(withJobLock(f.job, async () => null)).rejects.toThrow(
        'locked',
      );
    });
    const outside = resolve(await temporary(), 'outside.csv');
    await writeFile(outside, 'outside');
    f.manifest.resources[0]!.path = relative(f.directory, outside);
    await writeJson(f.path, f.manifest);
    expect((await checkJob(f.path, f.job))[0]?.message).toContain('inside');
  });
  it('extracts and discovers an authored HTML export without following external references', async () => {
    const f = await localDocument();
    f.manifest.resources[0] = resourceSchema.parse({
      ...csv,
      format: 'html-table',
      uri: 'http://127.0.0.1:9/source',
      path: 'source.html',
    });
    await writeFile(
      resolve(f.directory, 'source.html'),
      '<table><tr><th>ID</th><th>Title</th><th>URL</th></tr><tr><td>a</td><td>Own</td><td>/examples/copa.html</td></tr></table><img src="https://example.test/image.jpg">',
    );
    await writeJson(f.path, f.manifest);
    await checkJob(f.path, f.job);
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    expect(await discoverJob(f.path, f.job)).toHaveLength(1);
    expect((await extractJob(f.path, f.job)).resources[0]?.rows).toHaveLength(
      1,
    );
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe('permission and controlled HTTP', () => {
  it('blocks unlicensed Estadi resources before any network call, including encoded excluded paths', async () => {
    const directory = await temporary(),
      path = resolve(directory, 'estadi.json');
    const manifest = createEstadiManifest();
    await writeJson(path, manifest);
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    const findings = await checkJob(
      path,
      resolve(directory, 'job'),
      guardEstadi,
    );
    expect(findings).toHaveLength(manifest.resources.length);
    expect(fetch).not.toHaveBeenCalled();
    expect(() =>
      guardEstadi(
        manifest,
        resourceSchema.parse({
          id: 'bad',
          uri: 'https://www.estadiatletisme.cat/%61pi/private',
          kind: 'records',
          format: 'records-json',
        }),
      ),
    ).toThrow('excludes');
    expect(() =>
      assertPermission(
        syntheticManifest(1),
        resourceSchema.parse({
          ...csv,
          uri: 'https://www.estadiatletisme.cat/f7',
        }),
      ),
    ).toThrow('synthetic fixture');
  });
  it('honors robots longest rules, agent groups and encoded paths', () => {
    const text =
      'User-agent: *\nDisallow: /api/\nDisallow: /private\nAllow: /private/public\n';
    expect(robotsAllows(text, 'https://example.test/api/x')).toBe(false);
    expect(robotsAllows(text, 'https://example.test/%61pi/x')).toBe(false);
    expect(robotsAllows(text, 'https://example.test/private/public/doc')).toBe(
      true,
    );
    expect(
      robotsAllows(
        'User-agent: FootballLeagueExtractor\nDisallow: /\nUser-agent: *\nAllow: /',
        'https://example.test/f7',
      ),
    ).toBe(false);
  });
  it('uses ETag/304, detects changed content under one URL and preserves data on 404/500/redirect/terms change', async () => {
    const directory = await temporary(),
      path = resolve(directory, 'manifest.json'),
      job = resolve(directory, 'job');
    let payload = JSON.stringify([
        {
          type: 'document',
          externalId: 'http-document',
          locator: 'export/1',
          data: {
            title: 'Own authorized synthetic HTTP export',
            category: 'information',
            href: '/examples/competicion.html',
          },
        },
      ]),
      etag = '"one"',
      status = 200,
      terms = 'Own synthetic test terms',
      resourceRequests = 0,
      redirectedRequests = 0,
      conditional = 0;
    let omitEtag = false,
      modifiedConditional = 0;
    const robots = 'User-agent: *\nDisallow: /excluded\n';
    const server = createServer((req, res) => {
      if (req.url === '/robots.txt') return void res.end(robots);
      if (req.url === '/terms') return void res.end(terms);
      if (req.url === '/redirect-target') {
        redirectedRequests++;
        return void res.end('not permitted');
      }
      resourceRequests++;
      if (status === 302) {
        res.writeHead(302, { Location: '/redirect-target' });
        return void res.end();
      }
      if (status !== 200) {
        res.writeHead(status);
        return void res.end('error');
      }
      if (!omitEtag && req.headers['if-none-match'] === etag) {
        conditional++;
        res.writeHead(304);
        return void res.end();
      }
      if (
        omitEtag &&
        req.headers['if-modified-since'] === 'Fri, 04 Dec 2026 10:00:00 GMT'
      ) {
        modifiedConditional++;
        res.writeHead(304);
        return void res.end();
      }
      res.writeHead(200, {
        ...(omitEtag ? {} : { ETag: etag }),
        'Last-Modified': 'Fri, 04 Dec 2026 10:00:00 GMT',
        'Content-Type': 'application/json',
      });
      res.end(payload);
    });
    await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
    try {
      const address = server.address();
      if (!address || typeof address === 'string')
        throw new Error('No local server');
      const base = `http://127.0.0.1:${address.port}`;
      const manifest = manifestSchema.parse({
        ...syntheticManifest(1),
        bootstrap: [],
        resources: [
          {
            id: 'http',
            uri: `${base}/data`,
            format: 'records-json',
            kind: 'records',
          },
        ],
        access: {
          network: true,
          reviewedAt: '2026-12-05T12:00:00Z',
          allowedUrls: [`${base}/data`],
          robotsUrl: `${base}/robots.txt`,
          robotsHash: digest(robots),
          termsUrl: `${base}/terms`,
          termsHash: digest(terms),
        },
      });
      await writeJson(path, manifest);
      expect(await checkJob(path, job)).toEqual([]);
      const hash = (await loadJob(job)).resources.http!.hash;
      expect((await extractJob(path, job)).resources[0]?.rows).toHaveLength(1);
      expect((await normalizeJob(path, job)).promotable).toBe(true);
      expect(await checkJob(path, job)).toEqual([]);
      expect(conditional).toBe(1);
      await rm(resolve(job, 'content', hash!));
      expect(await checkJob(path, job)).toEqual([]); // 304 with a missing cache triggers an unconditional request.
      payload = '[1]';
      etag = '"two"';
      await checkJob(path, job);
      expect((await loadJob(job)).resources.http!.hash).not.toBe(hash);
      const previousHash = (await loadJob(job)).resources.http!.hash;
      payload = '[2]'; // Deliberately non-compliant ETag server; --full can audit the actual bytes.
      await checkJob(path, job);
      expect((await loadJob(job)).resources.http!.hash).toBe(previousHash);
      await checkJob(path, job, undefined, true);
      expect((await loadJob(job)).resources.http!.hash).not.toBe(previousHash);
      omitEtag = true;
      await checkJob(path, job);
      await checkJob(path, job);
      expect(modifiedConditional).toBe(1);
      for (const failure of [404, 500, 302]) {
        status = failure;
        expect((await checkJob(path, job))[0]?.severity).toBe('error');
      }
      expect(redirectedRequests).toBe(0);
      const requests = resourceRequests;
      terms = 'Changed terms';
      expect((await checkJob(path, job))[0]?.message).toContain(
        'Terms content changed',
      );
      expect(resourceRequests).toBe(requests);
    } finally {
      await new Promise<void>((done, reject) =>
        server.close((error) => (error ? reject(error) : done())),
      );
    }
  });
});
