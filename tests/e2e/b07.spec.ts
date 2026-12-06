import { expect, test } from '@playwright/test';
import { mkdtemp, cp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createDatabase } from '../../src/db/client';
import { manifestSchema } from '../../src/modules/extraction/contracts';
import { readJson, writeJson } from '../../src/modules/extraction/files';
import {
  checkJob,
  extractJob,
  normalizeJob,
  applyJob,
} from '../../src/modules/extraction/pipeline';

test('B07 three extracted publications update the SSR portal from isolated PostgreSQL with stable IDs', async ({
  page,
}) => {
  test.setTimeout(60000);
  const root = await mkdtemp(join(tmpdir(), 'football-b07-browser-'));
  const job = resolve(root, 'job'),
    slug = 'actualizacion-b07-e2e',
    base = `/o/${slug}/2026-27/torneo`;
  const { db, pool } = createDatabase(process.env.DATABASE_URL!);
  let firstMatchId: string | null = null;
  try {
    for (const publication of [1, 2, 3]) {
      const directory = resolve(root, `v${publication}`);
      await cp(
        resolve('fixtures/extraction/scenario', `v${publication}`),
        directory,
        { recursive: true },
      );
      const path = resolve(directory, 'manifest.json');
      const manifest = manifestSchema.parse(await readJson(path));
      manifest.organization.slug = slug;
      await writeJson(path, manifest);
      expect(await checkJob(path, job)).toEqual([]);
      await extractJob(path, job);
      expect((await normalizeJob(path, job)).promotable).toBe(true);
      const report = await applyJob(
        db,
        path,
        job,
        'Authored browser fixture test',
      );
      expect(report.errors).toEqual([]);
      const match = report.changes.find(
        (r) => r.type === 'match' && r.externalId === 'm1',
      )!;
      firstMatchId ??= match.id;
      expect(match.id).toBe(firstMatchId);
      await page.goto(`${base}/resultados?jornada=todas`);
      await expect(
        page.getByRole('heading', { name: 'Resultados', exact: true }),
      ).toBeVisible();
      await page
        .locator('.season-round')
        .first()
        .locator('summary')
        .first()
        .click();
      const game = page
        .locator('.match')
        .filter({ hasText: 'Atlético de la Alameda' })
        .filter({ hasText: 'Unión del Mirador' });
      await expect(game).toBeVisible();
      await expect(game.locator('.score > span')).toHaveText(
        publication === 1
          ? ['—', '—']
          : publication === 2
            ? ['2', '1']
            : ['1', '1'],
      );
      await expect(
        page.getByText('Última importación de la organización:', {
          exact: false,
        }),
      ).toBeVisible();
      if (publication >= 2) {
        await expect(page.locator('.match-status.postponed')).toHaveCount(1);
        await page.goto(`${base}/goleadores`);
        const player = page
          .locator('tbody tr')
          .filter({ hasText: 'Aina Ejemplo' });
        await expect(player).toBeVisible();
        await expect(player.locator('td').last()).toHaveText(
          publication === 2 ? '2' : '1',
        );
        await page.goto(`${base}/clasificacion?tabla=publicada`);
        const team = page
          .getByRole('table')
          .first()
          .locator('tbody tr')
          .filter({ hasText: 'Atlético de la Alameda' });
        await expect(team.locator('td').last()).toHaveText(
          publication === 2 ? '3' : '1',
        );
      }
    }
    const path = resolve(root, 'v3/manifest.json');
    expect(await checkJob(path, job)).toEqual([]);
    expect((await extractJob(path, job)).resources.every((r) => r.reused)).toBe(
      true,
    );
    await normalizeJob(path, job);
    expect(
      (await applyJob(db, path, job, 'Authored browser fixture repetition'))
        .status,
    ).toBe('unchanged');
    await page.goto(`${base}/calendario?jornada=todas`);
    await page
      .locator('.season-round')
      .nth(1)
      .locator('summary')
      .first()
      .click();
    await expect(page.getByText('20:30', { exact: true })).toBeVisible();
    for (const width of [390, 1440]) {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
      await page.goto(`${base}/resultados`);
      await expect(
        page.getByRole('heading', { name: 'Cargando competición…' }),
      ).toHaveCount(0);
      await expect(page.locator('#contenido')).toBeVisible();
      await expect(page.locator('.score.finished')).toBeVisible();
      await expect(page.locator('.score.finished > span')).toHaveText([
        '1',
        '1',
      ]);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      await page.screenshot({
        path: `docs/validation/b07/updated-results-${width}.png`,
        fullPage: true,
        animations: 'disabled',
      });
    }
    await page.goto('/o/liga-del-parque/2026-27');
    await expect(page.locator('#contenido')).toBeVisible();
    await expect(page.locator('#contenido')).not.toContainText(
      'Torneo de extracción',
    );
  } finally {
    await pool.end();
    if (root.startsWith(join(tmpdir(), 'football-b07-browser-')))
      await rm(root, { recursive: true, force: true });
  }
});

test('fourth organization is listed and all four records use the shared routes without Cup or scorer placeholders', async ({
  page,
}) => {
  await page.goto('/');
  await expect(
    page.getByRole('link', { name: /Liga Laboratorio Norte/ }),
  ).toBeVisible();
  await page.goto('/o/league-validation/spring-2027');
  await expect(
    page
      .getByRole('banner')
      .locator('strong', { hasText: 'Liga Laboratorio Norte' }),
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Torneo de primavera' }),
  ).toBeVisible();
  await expect(page.getByText('Copa', { exact: true })).toHaveCount(0);
  for (const view of [
    'calendario',
    'resultados',
    'clasificacion',
    'goleadores',
  ]) {
    await page.goto(`/o/league-validation/spring-2027/football-eight/${view}`);
    await expect(page.locator('#contenido')).toBeVisible();
    await expect(page.locator('#contenido')).toContainText(
      'Torneo de primavera',
    );
  }
  await page.goto('/o/league-validation/spring-2027/football-eight/goleadores');
  await expect(page.getByRole('heading', { name: 'Goleadores' })).toBeVisible();
  await expect(page.locator('tbody tr')).toHaveCount(0);
  await page.goto('/o/league-validation/spring-2027/documentos');
  await expect(
    page.getByRole('link', { name: /Protocolo de competición/ }),
  ).toBeVisible();
  await page.goto('/o/league-validation/spring-2027/informacion');
  await expect(
    page.getByRole('heading', { name: 'Liga Laboratorio Norte' }),
  ).toBeVisible();
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    await page.goto(
      '/o/league-validation/spring-2027/football-eight/resultados',
    );
    await expect(page.locator('#contenido')).toBeVisible();
    await expect(page.locator('.score.finished').first()).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
});
