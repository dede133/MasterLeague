import { expect, test, type Page } from '@playwright/test';
import { fixtureId } from '../../src/db/fixtures';

const home = '/o/liga-del-parque/2026-27';
const roble = `/o/demo-a/a-2099/liga-a/${fixtureId('a-stage-1')}`;
async function second(page: Page) {
  await page.goto(home);
  const href = await page
    .getByRole('link', { name: 'Segunda División', exact: true })
    .getAttribute('href');
  expect(href).toBeTruthy();
  return href!;
}
async function round(page: Page, order: number) {
  const select = page.getByLabel('Jornada', { exact: true });
  const value = await select
    .locator('option')
    .filter({ hasText: new RegExp(`^Jornada ${order}$`) })
    .getAttribute('value');
  expect(value).toBeTruthy();
  await select.selectOption(value!);
  await expect(select).toHaveValue(value!);
  await expect(select).toHaveAttribute('aria-busy', 'false');
}
async function noOverflow(page: Page) {
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
}

test('round limits, direct selection, team season, byes and URL history', async ({
  page,
}) => {
  const base = await second(page);
  await page.goto(`${base}/calendario`);
  await expect(
    page.getByLabel('Jornada', { exact: true }).locator('option'),
  ).toHaveCount(23);
  await round(page, 1);
  await expect(
    page.getByLabel('Jornada anterior', { exact: true }),
  ).toHaveAttribute('aria-disabled', 'true');
  await expect(page.locator('.match')).toHaveCount(5);
  await expect(page.locator('.bye')).toHaveCount(1);
  const resting = await page
    .locator('.bye .team > span:last-child')
    .innerText();
  const teamSelect = page.getByLabel('Equipo', { exact: true });
  const teamValue = await teamSelect
    .locator('option')
    .filter({ hasText: resting })
    .getAttribute('value');
  await teamSelect.selectOption(teamValue!);
  await expect(page.locator('.match')).toHaveCount(0);
  await expect(page.locator('.bye')).toHaveCount(1);
  await expect(page).toHaveURL(/equipo=/);
  const saved = page.url();
  await page.reload();
  await expect(page.locator('.bye .team > span:last-child')).toHaveText(
    resting,
  );
  await page
    .getByRole('link', { name: 'Jornada siguiente', exact: true })
    .click();
  await expect(page.locator('.match')).toHaveCount(1);
  await page.goBack();
  await expect(page).toHaveURL(saved);
  await page.goForward();
  await expect(page.locator('.match')).toHaveCount(1);
  await round(page, 22);
  await expect(
    page.getByLabel('Jornada siguiente', { exact: true }),
  ).toHaveAttribute('aria-disabled', 'true');
  const all = await page
    .getByLabel('Jornada', { exact: true })
    .locator('option')
    .filter({ hasText: 'Temporada completa' })
    .getAttribute('value');
  await page.getByLabel('Jornada', { exact: true }).selectOption(all!);
  await expect(page.locator('.season-round')).toHaveCount(22);
  await expect(page.locator('.match')).toHaveCount(20);
  await expect(page.locator('.bye')).toHaveCount(2);
  await page
    .getByRole('navigation', { name: 'Apartados de competición' })
    .getByRole('link', { name: 'Resultados', exact: true })
    .click();
  await expect(page).toHaveURL(/resultados\?jornada=todas&equipo=/);
  await expect(page.locator('.match')).toHaveCount(20);
});

test('results include partial rounds, postponed and pending matches, and valid zero scores', async ({
  page,
}) => {
  const base = await second(page);
  await page.goto(`${base}/resultados`);
  await expect(page.locator('.round-list h2')).toHaveText('Jornada 9');
  await expect(page.locator('.match-status.finished')).toHaveCount(4);
  await expect(page.locator('.match-status.postponed')).toHaveCount(1);
  await expect(page.locator('.round-outcome')).toContainText('4 de 5');
  await round(page, 10);
  await expect(page.locator('.round-outcome')).toContainText(
    'Sin resultados confirmados',
  );
  await expect(page.locator('.match-status.finished')).toHaveCount(0);
  await page.goto(`${roble}/resultados`);
  await round(page, 1);
  await expect(page.locator('.score')).toHaveText('00');
  await expect(page.locator('.match-status.finished')).toHaveCount(1);
  await page.goto('/o/demo-b/b-2099/liga-b/resultados');
  await page
    .getByLabel('Jornada', { exact: true })
    .selectOption({ label: 'Temporada completa' });
  await page
    .locator('.season-round > summary')
    .evaluateAll((nodes) =>
      nodes.forEach(
        (n) => ((n.parentElement as HTMLDetailsElement).open = true),
      ),
    );
  await expect(page.locator('.match-status.cancelled')).toHaveCount(1);
});

test('published values, calculated rules, discrepancies, unknown sources and knockout scope', async ({
  page,
}) => {
  await page.goto(`${roble}/clasificacion`);
  await expect(page.locator('.standing-origin')).toContainText(
    'Clasificación publicada',
  );
  await expect(page.locator('.comparison-note')).toContainText(
    'valor diferente',
  );
  await expect(page.locator('.comparison-note')).toContainText(
    'fecha de publicación no está informada',
  );
  await page
    .getByText('Consultar diferencias y cobertura', { exact: true })
    .click();
  await expect(page.locator('.comparison-note')).toContainText(
    'Publicada 1 / Calculada 0',
  );
  await page.getByRole('link', { name: 'Calculada', exact: true }).click();
  await expect(page.locator('.standings-notice').first()).toContainText(
    'provisional',
  );
  await page
    .getByText('Puntuación, desempates y ajustes', { exact: true })
    .click();
  await expect(page.locator('.standing-rules')).toContainText(
    '-1 puntos desde jornada 2',
  );
  await page.goto('/o/demo-b/b-2099/liga-b/clasificacion');
  await expect(page.locator('.standing-origin')).toContainText('calculada');
  await page
    .getByText('Puntuación, desempates y ajustes', { exact: true })
    .click();
  await expect(page.locator('.standing-rules')).toContainText('Victoria 4');
  await page.getByRole('link', { name: 'Publicada', exact: true }).click();
  await expect(
    page.getByText('No hay clasificación publicada', { exact: false }),
  ).toBeVisible();
  await page.goto(
    `/o/demo-b/b-2098/torneo-b/${fixtureId('b-groups')}/clasificacion`,
  );
  await expect(page.getByRole('table')).toHaveCount(2);
  await page.goto(
    `/o/demo-b/b-2098/torneo-b/${fixtureId('b-knockout')}/clasificacion`,
  );
  await expect(
    page.getByText('La clasificación de liga no se aplica', { exact: false }),
  ).toBeVisible();
  await expect(page.getByRole('table')).toHaveCount(0);
});

test('invalid filters, empty competition, unplayed season and summary links', async ({
  page,
}) => {
  const base = await second(page);
  for (const query of [
    'jornada=incorrecta',
    `equipo=${fixtureId('a-team-1')}`,
    'equipo=a&equipo=b',
    'tabla=calculada',
    'extra=1',
  ]) {
    await page.goto(`${base}/calendario?${query}`);
    await expect(
      page.getByRole('heading', { name: 'Selección no válida' }),
    ).toBeVisible();
    await expect(page.locator('.match')).toHaveCount(0);
  }
  await page.getByRole('link', { name: 'Restablecer selección' }).click();
  await expect(
    page.getByRole('heading', { name: 'Calendario', exact: true }),
  ).toBeVisible();
  await page.goto(base);
  await page
    .getByRole('link', { name: 'Próximos partidos', exact: true })
    .click();
  await expect(page).toHaveURL(`${base}/calendario`);
  await page.goto(base);
  await page
    .getByRole('link', { name: 'Últimos resultados', exact: true })
    .click();
  await expect(page).toHaveURL(`${base}/resultados`);
  await page.goto(base);
  await page
    .getByRole('link', { name: 'Clasificación', exact: true })
    .first()
    .click();
  await expect(page).toHaveURL(`${base}/clasificacion`);
  await page.goto('/o/casos-b04/a-2099/sin-partidos/calendario');
  await expect(page.locator('.match')).toHaveCount(0);
  await expect(
    page.getByRole('heading', {
      name: 'Fase sin partidos · Jornada sin partidos',
    }),
  ).toBeVisible();
  await page.goto('/o/casos-b04/a-2099/liga-a/resultados');
  await expect(page.locator('.match-status.finished')).toHaveCount(0);
  await expect(page.locator('.round-outcome')).toContainText(
    'Sin resultados confirmados',
  );
  await page.goto('/o/casos-b04/a-2099/liga-a/clasificacion');
  await expect(page.getByRole('table')).toHaveCount(2);
  await expect(
    page.getByText('Sin resultados confirmados.', { exact: false }).first(),
  ).toBeVisible();
});

test('complete pages preserve the view and reset incompatible filters on context changes', async ({
  page,
}) => {
  const base = await second(page);
  await page.goto(`${base}/calendario?jornada=todas`);
  const team = await page
    .getByLabel('Equipo', { exact: true })
    .locator('option')
    .nth(1)
    .getAttribute('value');
  await page.getByLabel('Equipo', { exact: true }).selectOption(team!);
  await expect(page).toHaveURL(/equipo=/);
  await page
    .getByRole('link', { name: 'Primera División', exact: true })
    .click();
  await expect(page).toHaveURL(/\/calendario$/);
  await expect(
    page.getByLabel('Jornada', { exact: true }).locator('option'),
  ).toHaveCount(15);
  await expect(page.locator('.match')).toHaveCount(4);
  await page
    .getByRole('navigation', { name: 'Apartados de competición' })
    .getByRole('link', { name: 'Resultados', exact: true })
    .click();
  await expect(
    page
      .getByRole('navigation', { name: 'Apartados de competición' })
      .getByRole('link', { name: 'Resultados', exact: true }),
  ).toHaveAttribute('aria-current', 'page');
  await page
    .getByRole('link', { name: 'Copa del Parque', exact: true })
    .click();
  await expect(page).toHaveURL(/\/copa\/resultados$/);
  await page
    .getByRole('navigation', { name: 'Fases', exact: true })
    .getByRole('link', { name: 'Fase de grupos', exact: true })
    .click();
  await page
    .getByRole('navigation', { name: 'Grupos', exact: true })
    .getByRole('link', { name: 'Grupo A', exact: true })
    .click();
  await expect(
    page.getByRole('heading', { name: 'Fase de grupos · Grupo A', level: 1 }),
  ).toBeVisible();
  await expect(page.locator('.match')).toHaveCount(2);
  await expect(
    page.getByLabel('Equipo', { exact: true }).locator('option'),
  ).toHaveCount(5);
  await page.locator('.organization-menu > summary').click();
  await page
    .getByLabel('Organización', { exact: true })
    .selectOption('/o/demo-b');
  await expect(page).toHaveURL(/\/o\/demo-b$/);
  await expect(
    page.getByText('Racing del Puente', { exact: true }),
  ).toHaveCount(0);
  await page.locator('.season-menu > summary').click();
  await page
    .getByLabel('Temporada', { exact: true })
    .selectOption('/o/demo-b/b-2099');
  await page
    .getByRole('link', { name: 'Liga B · sintética', exact: true })
    .click();
  await page
    .getByRole('navigation', { name: 'Apartados de competición' })
    .getByRole('link', { name: 'Clasificación', exact: true })
    .click();
  await expect(page.locator('.standing-origin')).toContainText('calculada');
});

for (const viewport of [
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1440, height: 900 },
  { width: 1920, height: 1080 },
]) {
  test(`B04 visual review and table scrolling ${viewport.width}px`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    const shot = async (name: string) => {
      await expect(page.locator('.full-sports-page')).toBeVisible();
      if (name === 'calculated')
        await expect(page.locator('.standing-origin strong')).toContainText(
          'calculada',
        );
      if (name === 'partial-results')
        await expect(page.locator('.round-outcome')).toContainText('4 de 5');
      if (name === 'empty')
        await expect(
          page.getByText('No hay encuentros en esta selección.', {
            exact: true,
          }),
        ).toBeVisible();
      if (name === 'knockout')
        await expect(
          page.getByText(
            'La clasificación de liga no se aplica a una fase eliminatoria.',
            { exact: true },
          ),
        ).toBeVisible();
      if (name === 'unplayed')
        await expect(
          page
            .getByText('Sin resultados confirmados.', { exact: false })
            .first(),
        ).toBeVisible();
      await expect(page.locator('select[aria-busy="true"]')).toHaveCount(0);
      await page.evaluate(() => document.fonts.ready);
      await page.evaluate(() => window.scrollTo(0, 0));
      await noOverflow(page);
      await page.screenshot({
        path: `docs/validation/b05/regression/${name}-${viewport.width}.png`,
        fullPage: true,
        animations: 'disabled',
      });
      await page.screenshot({
        path: `docs/validation/b05/regression/${name}-${viewport.width}-viewport.png`,
        animations: 'disabled',
      });
    };
    const base = await second(page);
    await page.goto(`${base}/calendario`);
    await round(page, 10);
    await shot('calendar');
    await page.getByLabel('Jornada', { exact: true }).focus();
    await shot('round-selector');
    const option = await page
      .getByLabel('Equipo', { exact: true })
      .locator('option')
      .nth(1)
      .getAttribute('value');
    await page.getByLabel('Equipo', { exact: true }).selectOption(option!);
    await shot('team-calendar');
    await page.goto(`${base}/resultados`);
    await shot('partial-results');
    await round(page, 1);
    await shot('results');
    await page.goto(`${base}/clasificacion`);
    await expect(page.getByRole('table').locator('tbody tr')).toHaveCount(11);
    await shot('standings');
    const region = page.getByRole('region', { name: /Clasificación de/ });
    await region.focus();
    await region.evaluate((el) => {
      el.scrollLeft = el.scrollWidth;
    });
    await noOverflow(page);
    const sticky = await region
      .locator('tbody tr')
      .first()
      .locator('th')
      .boundingBox();
    expect(sticky!.x).toBeGreaterThanOrEqual(0);
    expect(sticky!.x + sticky!.width).toBeLessThan(viewport.width);
    await shot('standings-scroll');
    await page.getByRole('link', { name: 'Calculada', exact: true }).click();
    await shot('calculated');
    await page.goto(`${roble}/clasificacion`);
    await page
      .getByText('Consultar diferencias y cobertura', { exact: true })
      .click();
    await shot('discrepancy');
    await page.goto('/o/casos-b04/a-2099/sin-partidos/resultados');
    await shot('empty');
    await page.goto('/o/casos-b04/a-2099/liga-a/clasificacion');
    await shot('unplayed');
    await page.goto(
      `/o/demo-b/b-2098/torneo-b/${fixtureId('b-knockout')}/clasificacion`,
    );
    await shot('knockout');
    expect(errors).toEqual([]);
  });
}
