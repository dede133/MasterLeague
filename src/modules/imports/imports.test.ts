import { describe, expect, it } from 'vitest';
import { mkdtemp, readFile, writeFile, unlink, rmdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { adaptSyntheticFixtures } from '../../adapters/local-synthetic';
import { importSchema, normalizeTeamName } from './contract';
import { inputHash } from './plan';
import { MAX_IMPORT_BYTES, readImportFile } from './read-file';

describe('versioned import contract', () => {
  it('adapts both B01 structures without mutating their source or using a database', () => {
    const a = adaptSyntheticFixtures('demo-a');
    const b = adaptSyntheticFixtures('demo-b');
    expect(a.records).toHaveLength(44);
    expect(b.records.filter((r) => r.type === 'group')).toHaveLength(2);
    expect(b.records.filter((r) => r.type === 'season')).toHaveLength(2);
    expect(a.source.dataKind).toBe('synthetic');
    expect(b.source.dataKind).toBe('synthetic');
    expect(a.records.every((r) => !r.targetId)).toBe(true);
    expect(
      adaptSyntheticFixtures('demo-a', true).records.every((r) => !!r.targetId),
    ).toBe(true);
  });
  it('rejects unknown versions, undeclared properties and malformed scores', () => {
    const file = adaptSyntheticFixtures('demo-a');
    expect(importSchema.safeParse({ ...file, version: 2 }).success).toBe(false);
    expect(importSchema.safeParse({ ...file, surprise: true }).success).toBe(
      false,
    );
    const match = file.records.find((r) => r.type === 'match')!;
    expect(
      importSchema.safeParse({
        ...file,
        records: [
          { ...match, data: { result: { homeGoals: 0, awayGoals: -1 } } },
        ],
      }).success,
    ).toBe(false);
    expect(
      importSchema.safeParse({
        ...file,
        records: [{ ...match, data: { homeGoals: 0 } }],
      }).success,
    ).toBe(false);
  });
  it('accepts a source-configured brand and rejects invalid colors', () => {
    const file = adaptSyntheticFixtures('demo-a');
    file.organization.data.branding = { primaryColor: '#8437b1' };
    expect(importSchema.safeParse(file).success).toBe(true);
    file.organization.data.branding = { primaryColor: 'purple' };
    expect(importSchema.safeParse(file).success).toBe(false);
  });
  it('preserves omission, null and explicit clear as different input intents', () => {
    const file = adaptSyntheticFixtures('demo-a');
    const match = file.records.find((r) => r.type === 'match')!;
    const make = (data: unknown) =>
      importSchema.parse({ ...file, records: [{ ...match, data }] }).records[0]!
        .data;
    expect(make({})).not.toHaveProperty('scheduledTime');
    expect(make({ scheduledTime: null })).toHaveProperty('scheduledTime', null);
    expect(make({ scheduledTime: { $clear: true } })).toHaveProperty(
      'scheduledTime',
      { $clear: true },
    );
    expect(
      importSchema.safeParse({
        ...file,
        records: [{ ...match, data: { status: { $clear: true } } }],
      }).success,
    ).toBe(false);
  });
  it('normalizes only Unicode, whitespace and case', () => {
    expect(normalizeTeamName('  ＡZUL\u00a0 DEMO ')).toBe('azul demo');
    expect(normalizeTeamName('Peña FC')).not.toBe(normalizeTeamName('Pena FC'));
    expect(normalizeTeamName('Azul F.C.')).not.toBe(
      normalizeTeamName('Azul FC'),
    );
  });
  it('rejects invalid dates, times and anonymous new identities', () => {
    const file = adaptSyntheticFixtures('demo-a');
    const match = file.records.find((r) => r.type === 'match')!;
    for (const data of [
      { scheduledDate: '2099-02-30' },
      { scheduledTime: '25:00' },
      { timezone: 'Not/AZone' },
    ])
      expect(
        importSchema.safeParse({ ...file, records: [{ ...match, data }] })
          .success,
      ).toBe(false);
    expect(
      importSchema.safeParse({
        ...file,
        records: [
          { type: 'team', locator: 'x', data: { name: 'No stable key' } },
        ],
      }).success,
    ).toBe(false);
  });
  it('hashes key order consistently and keeps clear distinct from unknown', () => {
    const file = adaptSyntheticFixtures('demo-a');
    expect(inputHash(file)).toBe(
      inputHash(importSchema.parse(JSON.parse(JSON.stringify(file)))),
    );
    const match = file.records.find((r) => r.type === 'match')!;
    expect(
      inputHash(
        importSchema.parse({
          ...file,
          records: [{ ...match, data: { result: null } }],
        }),
      ),
    ).not.toBe(
      inputHash(
        importSchema.parse({
          ...file,
          records: [{ ...match, data: { result: { $clear: true } } }],
        }),
      ),
    );
  });
  it('reads the checked-in JSON examples and rejects the invalid example', async () => {
    expect(
      (await readImportFile('fixtures/imports/initial-a.json')).records,
    ).toHaveLength(44);
    await expect(
      readImportFile('fixtures/imports/invalid.json'),
    ).rejects.toThrow();
    const invalid = JSON.parse(
      await readFile('fixtures/imports/invalid.json', 'utf8'),
    ) as Record<string, unknown>;
    expect(invalid.version).toBe(999);
  });
  it('rejects malformed JSON, invalid UTF-8 and oversized files without a database', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'football-import-'));
    const path = join(directory, 'invalid.json');
    try {
      await writeFile(path, '{"version":');
      await expect(readImportFile(path)).rejects.toBeInstanceOf(SyntaxError);
      const cli = spawnSync(
        process.execPath,
        ['--import', 'tsx', 'scripts/import.ts', 'validate', path],
        { encoding: 'utf8', timeout: 15000 },
      );
      expect(cli.status).toBe(2);
      expect(JSON.parse(cli.stderr)).toMatchObject({
        status: 'invalid',
        error: 'Malformed JSON',
      });
      await writeFile(path, Buffer.from([0xff, 0xfe]));
      await expect(readImportFile(path)).rejects.toThrow();
      await writeFile(path, Buffer.alloc(MAX_IMPORT_BYTES + 1, 32));
      await expect(readImportFile(path)).rejects.toThrow('2 MiB');
    } finally {
      await unlink(path);
      await rmdir(directory);
    }
  });
});
