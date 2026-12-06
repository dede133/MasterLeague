import { expect, test, type Page } from '@playwright/test';
import { fixtureId } from '../../src/db/fixtures';
const home = '/o/liga-del-parque/2026-27';
const names = ['Primera División', 'Segunda División', 'Tercera División'];
async function divisions(page: Page) {
  await page.goto(home);
  return Promise.all(
    names.map(
      async (name) =>
        (await page
          .getByRole('link', { name, exact: true })
          .getAttribute('href'))!,
    ),
  );
}
const rows = (page: Page) =>
  page.locator('.scorer-panel .scorer-table tbody tr');
async function search(page: Page, name: string) {
  await page.getByRole('searchbox', { name: 'Nombre del jugador' }).fill(name);
  await page.getByRole('button', { name: 'Buscar', exact: true }).click();
  await expect(page).toHaveURL(/buscar=/);
  await expect(page.locator('.scorer-panel')).toBeVisible();
}
async function team(page: Page, name: string) {
  await page
    .getByLabel('Equipo', { exact: true })
    .selectOption({ label: name });
  await expect(page.getByLabel('Equipo', { exact: true })).toHaveAttribute(
    'aria-busy',
    'false',
  );
  await expect(page).toHaveURL(/equipo=/);
}

test('complete ranking, published positions, ties, homonyms, team/name intersection and persistent URLs', async ({
  page,
}) => {
  const [, base] = await divisions(page);
  await page.goto(`${base}/goleadores`);
  await expect(rows(page)).toHaveCount(33);
  await expect(page.getByRole('note')).toContainText(
    'Posiciones de la publicación',
  );
  await expect(rows(page).last().locator('.rank')).toHaveText('—');
  await search(page, 'alex cerezo');
  await expect(rows(page)).toHaveCount(2);
  const before = await rows(page).evaluateAll((elements) =>
    elements.map((el) => ({
      rank: el.querySelector('.rank')!.textContent,
      team: el.querySelector('.scorer-team-desktop .team > span:last-child')!
        .textContent!,
    })),
  );
  expect(new Set(before.map((r) => r.team)).size).toBe(2);
  await team(page, before[1]!.team);
  await expect(rows(page)).toHaveCount(1);
  await expect(rows(page).first().locator('.rank')).toHaveText(
    before[1]!.rank!,
  );
  const saved = page.url();
  await page.reload();
  await expect(rows(page)).toHaveCount(1);
  await expect(page.getByRole('searchbox')).toHaveValue('alex cerezo');
  await page.getByRole('link', { name: 'Por goles', exact: true }).click();
  await expect(page).toHaveURL(/orden=goles/);
  await expect(page.getByRole('note')).toContainText('Posiciones por goles');
  await page.goBack();
  await expect(page).toHaveURL(saved);
  await page.goForward();
  await expect(page).toHaveURL(/orden=goles/);
  await page.getByRole('link', { name: 'Limpiar filtros' }).click();
  await expect(rows(page)).toHaveCount(33);
  await search(page, 'jugador inexistente');
  await expect(
    page.getByText(
      'No hay jugadores publicados que coincidan con los filtros.',
      { exact: true },
    ),
  ).toBeVisible();
});

for (const [i, divisionName] of names.entries()) {
  test(`shared summaries, full sports pages, round/team filters and scorer navigation: ${divisionName}`, async ({
    page,
  }) => {
    const paths = await divisions(page);
    const base = paths[i]!;
    await page.goto(base);
    await expect(page.locator('.scorer-summary tbody tr')).toHaveCount(3);
    await page
      .getByRole('link', { name: 'Ver ranking disponible', exact: true })
      .click();
    await expect(page).toHaveURL(`${base}/goleadores`);
    await expect(rows(page)).toHaveCount([24, 33, 12][i]!);
    await expect(
      page.getByRole('heading', { name: names[i]!, level: 1 }),
    ).toBeVisible();
    await page.goto(`${base}/calendario`);
    await expect(
      page.getByLabel('Jornada', { exact: true }).locator('option'),
    ).toHaveCount([15, 23, 15][i]!);
    await page
      .getByLabel('Jornada', { exact: true })
      .selectOption({ label: 'Jornada 1' });
    await expect(page.locator('.round-list h2')).toHaveText('Jornada 1');
    const option = await page
      .getByLabel('Equipo', { exact: true })
      .locator('option')
      .nth(1)
      .getAttribute('value');
    await page.getByLabel('Equipo', { exact: true }).selectOption(option!);
    await expect(page).toHaveURL(/equipo=/);
    await expect(page.locator('.match')).toHaveCount(1);
    await page
      .getByRole('navigation', { name: 'Apartados de competición' })
      .getByRole('link', { name: 'Resultados', exact: true })
      .click();
    await expect(page.locator('.round-outcome')).toContainText(
      'resultado confirmado',
    );
    await page.goto(`${base}/clasificacion`);
    await expect(page.getByRole('table').locator('tbody tr')).toHaveCount(
      [8, 11, 8][i]!,
    );
    await page.getByRole('link', { name: 'Calculada', exact: true }).click();
    await expect(page.locator('.standing-origin')).toContainText('calculada');
    await page.goto(`${base}/goleadores?buscar=alex`);
    const next = (i + 1) % paths.length;
    await page.getByRole('link', { name: names[next]!, exact: true }).click();
    await expect(page).toHaveURL(`${paths[next]}/goleadores`);
    await expect(page.getByRole('searchbox')).toHaveValue('');
  });
}

test('partial publication, teams without rows, unknown coverage and source detail', async ({
  page,
}) => {
  const [, , base] = await divisions(page);
  await page.goto(`${base}/goleadores`);
  await expect(rows(page)).toHaveCount(12);
  await expect(page.getByRole('note')).toContainText(
    'Cobertura de jugadores no acreditada',
  );
  const present = await rows(page)
    .locator('.scorer-team-desktop .team > span:last-child')
    .allTextContents();
  const options = await page
    .getByLabel('Equipo', { exact: true })
    .locator('option')
    .allTextContents();
  const absent = options.slice(1).find((name) => !present.includes(name));
  expect(absent).toBeTruthy();
  await team(page, absent!);
  await expect(rows(page)).toHaveCount(0);
  await expect(
    page.getByText(
      'No hay jugadores publicados que coincidan con los filtros.',
      { exact: true },
    ),
  ).toBeVisible();
  await page
    .getByText('Procedencia y alcance del ranking', { exact: true })
    .click();
  await expect(page.locator('.scorer-provenance')).toContainText(
    'Identidad de fuente:',
  );
  await expect(page.locator('.scorer-provenance')).toContainText(
    'no se suman filas',
  );
});

test('A/B, season changes, absent individual statistics, incompatible table tabs and invalid filters', async ({
  page,
}) => {
  const a = `/o/demo-a/a-2099/liga-a/${fixtureId('a-stage-1')}`;
  await page.goto(`${a}/goleadores`);
  await expect(rows(page)).toHaveCount(2);
  await expect(rows(page).locator('.rank')).toHaveText(['1', '1']);
  await page.locator('.organization-menu > summary').click();
  await page
    .getByLabel('Organización', { exact: true })
    .selectOption('/o/demo-b');
  await expect(page).toHaveURL(/\/o\/demo-b$/);
  await page.locator('.season-menu > summary').click();
  await page
    .getByLabel('Temporada', { exact: true })
    .selectOption('/o/demo-b/b-2099');
  await page
    .getByRole('link', { name: 'Liga B · sintética', exact: true })
    .click();
  await page
    .getByRole('navigation', { name: 'Apartados de competición' })
    .getByRole('link', { name: 'Goleadores', exact: true })
    .click();
  await expect(
    page.getByText(
      'No hay un ranking de goleadores publicado para esta selección.',
      { exact: true },
    ),
  ).toBeVisible();
  await expect(
    page.getByText('Goleador ficticio 1', { exact: true }),
  ).toHaveCount(0);
  await page.goto(
    `/o/demo-b/b-2098/torneo-b/${fixtureId('b-knockout')}/goleadores`,
  );
  await expect(
    page
      .getByRole('navigation', { name: 'Apartados de competición' })
      .getByRole('link', { name: 'Clasificación', exact: true }),
  ).toHaveCount(0);
  for (const query of [
    'buscar=a&buscar=b',
    'orden=otro',
    'jornada=todas',
    `equipo=${fixtureId('foreign')}`,
    `buscar=${'a'.repeat(101)}`,
  ]) {
    await page.goto(`${a}/goleadores?${query}`);
    await expect(
      page.getByRole('heading', { name: 'Selección no válida' }),
    ).toBeVisible();
    await expect(rows(page)).toHaveCount(0);
  }
});

for (const viewport of [
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1440, height: 900 },
  { width: 1920, height: 1080 },
]) {
  test(`B05 visual review ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const paths = await divisions(page);
    const shot = async (name: string) => {
      await expect(
        page.locator(
          name === 'division-summary' ? '.scorer-summary' : '.scorers-page',
        ),
      ).toBeVisible();
      await expect(page.locator('select[aria-busy="true"]')).toHaveCount(0);
      await page.evaluate(() => document.fonts.ready);
      await page.evaluate(() => window.scrollTo(0, 0));
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      await page.screenshot({
        path: `docs/validation/b05/${name}-${viewport.width}.png`,
        fullPage: true,
        animations: 'disabled',
        caret: 'initial',
      });
      await page.screenshot({
        path: `docs/validation/b05/${name}-${viewport.width}-viewport.png`,
        animations: 'disabled',
        caret: 'initial',
      });
    };
    for (const [i, base] of paths.entries()) {
      await page.goto(`${base}/goleadores`);
      await expect(rows(page)).toHaveCount([24, 33, 12][i]!);
      await expect(
        page
          .getByRole('navigation', { name: 'Apartados de competición' })
          .getByRole('link', { name: 'Goleadores', exact: true }),
      ).toBeInViewport({ ratio: 1 });
      if (viewport.width === 390)
        expect(
          (await rows(page).first().locator('.scorer-name').boundingBox())!.y,
        ).toBeLessThan(700);
      await shot(['first', 'second', 'third-partial'][i]!);
    }
    await page.goto(`${paths[1]}/goleadores`);
    await expect(rows(page)).toHaveCount(33);
    const selected = await rows(page)
      .nth(5)
      .locator('.scorer-team-desktop .team > span:last-child')
      .textContent();
    await team(page, selected!);
    await expect(rows(page)).toHaveCount(3);
    await shot('team');
    await page.goto(`${paths[1]}/goleadores`);
    await search(page, 'alex cerezo');
    await expect(rows(page)).toHaveCount(2);
    await shot('search-homonyms');
    await page.getByRole('link', { name: 'Por goles', exact: true }).click();
    await expect(page.getByRole('note')).toContainText('Posiciones por goles');
    if (viewport.width === 390)
      expect(
        (await rows(page).first().locator('.scorer-name').boundingBox())!.y,
      ).toBeLessThan(700);
    await shot('goals-order');
    await page.goto(paths[1]!);
    await expect(page.locator('.scorer-summary')).toBeVisible();
    await shot('division-summary');
    await page.goto(`${home}/copa/goleadores`);
    await expect(
      page.getByText(
        'No hay un ranking de goleadores publicado para esta selección.',
        { exact: true },
      ),
    ).toHaveCount(3);
    await shot('no-ranking');
    expect(errors).toEqual([]);
  });
}
