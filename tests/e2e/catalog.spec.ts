import { expect, test, type Page } from '@playwright/test';
import { fixtureId } from '../../src/db/fixtures';
const a = '/o/demo-a/a-2099';
const b = '/o/demo-b/b-2098';
const roble = `${a}/liga-a/${fixtureId('a-stage-1')}`;
const olmo = `${a}/liga-a/${fixtureId('a-stage-2')}`;
const groups = `${b}/torneo-b/${fixtureId('b-groups')}`;
const knockout = `${b}/torneo-b/${fixtureId('b-knockout')}`;
async function organization(page: Page, path: string) {
  await page.locator('.organization-menu > summary').click();
  await page.getByLabel('Organización', { exact: true }).selectOption(path);
}
async function alignedScores(page: Page) {
  const deltas = await page.locator('.match').evaluateAll((matches) =>
    matches.flatMap((match) => {
      const teams = match.querySelectorAll('.opponents > .team');
      const scores = match.querySelectorAll('.score > span');
      return [...teams].map((team, i) => {
        const t = team.getBoundingClientRect(),
          s = scores[i]!.getBoundingClientRect();
        return Math.abs(t.top + t.height / 2 - s.top - s.height / 2);
      });
    }),
  );
  expect(deltas.length).toBeGreaterThan(0);
  expect(deltas.every((delta) => delta <= 1)).toBe(true);
}

test('complete organization, season, competition, division and group navigation', async ({
  page,
}) => {
  await page.goto('/');
  await page
    .getByRole('navigation', { name: 'Organizaciones', exact: true })
    .getByRole('link', { name: /Organización A/ })
    .click();
  await expect(
    page.getByRole('heading', { name: 'Próximos partidos' }),
  ).toBeVisible();
  await page.getByRole('link', { name: 'División Roble', exact: true }).click();
  await expect(
    page.getByRole('heading', {
      name: 'División Roble',
      level: 1,
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole('table', { name: /Clasificación publicada/ }),
  ).toBeVisible();
  await alignedScores(page);
  await page.getByRole('link', { name: 'División Olmo', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'División Olmo', level: 1, exact: true }),
  ).toBeVisible();
  await expect(page.getByRole('table')).toHaveCount(0);
  await organization(page, '/o/demo-b');
  await expect(page.getByLabel('Temporada', { exact: true })).toHaveValue(b);
  await expect(page.getByText('División Roble', { exact: true })).toHaveCount(
    0,
  );
  await page
    .getByRole('link', { name: 'Torneo B · sintético', exact: true })
    .click();
  await page
    .getByRole('navigation', { name: 'Fases', exact: true })
    .getByRole('link', { name: 'Fase de grupos', exact: true })
    .click();
  await page
    .getByRole('navigation', { name: 'Grupos', exact: true })
    .getByRole('link', { name: 'Grupo Norte', exact: true })
    .click();
  await expect(
    page.getByRole('heading', {
      name: 'Fase de grupos · Grupo Norte',
      level: 1,
      exact: true,
    }),
  ).toBeVisible();
  await expect(page.locator('.match')).toHaveCount(1);
  await page
    .getByRole('navigation', { name: 'Fases', exact: true })
    .getByRole('link', { name: 'Eliminatorias', exact: true })
    .click();
  await expect(page.getByText('Plaza pendiente', { exact: true })).toHaveCount(
    2,
  );
  await expect(
    page.getByRole('navigation', { name: 'Grupos', exact: true }),
  ).toHaveCount(0);
  await page.locator('.season-menu > summary').click();
  await page
    .getByLabel('Temporada', { exact: true })
    .selectOption('/o/demo-b/b-2099');
  await expect(
    page.getByRole('link', { name: 'Liga B · sintética', exact: true }),
  ).toBeVisible();
  await expect(page.getByText('Plaza pendiente', { exact: true })).toHaveCount(
    0,
  );
  await page
    .getByRole('link', { name: 'Liga B · sintética', exact: true })
    .click();
  await expect(
    page.getByRole('heading', { name: 'Liga B · sintética', level: 1 }),
  ).toBeVisible();
  await organization(page, '/o/demo-a');
  await expect(page.getByLabel('Temporada', { exact: true })).toHaveValue(a);
  await expect(
    page.getByText('Liga B · sintética', { exact: true }),
  ).toHaveCount(0);
});

test('invalid and cross-context URLs never silently fall back to another selection', async ({
  page,
}) => {
  for (const path of [
    '/o/no-existe',
    '/o/demo-a/b-2098',
    `${a}/torneo-b`,
    `${a}/liga-a/${fixtureId('b-groups')}`,
    `${groups}/${fixtureId('a-stage-1')}`,
    `${a}/liga-a/invalid`,
    `${roble}/extra/extra`,
  ]) {
    await page.goto(path);
    await expect(
      page.getByRole('heading', { name: 'Selección no disponible' }),
    ).toBeVisible();
    await expect(page.locator('.match')).toHaveCount(0);
  }
  await page.getByRole('link', { name: 'Volver al inicio' }).click();
  await expect(
    page.getByRole('navigation', { name: 'Organizaciones', exact: true }),
  ).toBeVisible();
});

test('sports states, provenance, nulls and published standings remain distinct', async ({
  page,
}) => {
  await page.goto(`${a}/liga-a`);
  await expect(page.locator('.match-status.finished')).toHaveCount(3);
  await expect(page.locator('.match-status.postponed')).toBeVisible();
  await expect(
    page.getByText('Fecha pendiente', { exact: true }).first(),
  ).toBeVisible();
  await expect(page.getByRole('table')).toContainText('Pts');
  await expect(
    page.getByText('Publicada · demostración', { exact: true }),
  ).toBeVisible();
  const postponed = page
    .locator('.match-group')
    .filter({ has: page.locator('.match-status.postponed') });
  await expect(postponed.locator('.score')).toHaveText('——');
  await postponed.locator('.match-details > summary').click();
  await expect(
    postponed.getByText(/Programación: fixture:src\/db\/fixtures.ts/),
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Calendario', exact: true }),
  ).toHaveAttribute('href', `${a}/liga-a/calendario`);
  await expect(
    page.getByRole('link', { name: 'Goleadores', exact: true }).first(),
  ).toHaveAttribute('href', `${a}/liga-a/goleadores`);
  await page.goto('/o/demo-b/b-2099/liga-b');
  await expect(page.locator('.match-status.cancelled')).toBeVisible();
});

test('keyboard focus and skip link reach the main content', async ({
  page,
}) => {
  await page.goto(a);
  await expect(
    page.getByRole('heading', { name: 'Partidos', level: 1, exact: true }),
  ).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(
    page.getByRole('link', { name: 'Saltar al contenido' }),
  ).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#contenido$/);
  await expect(page.locator('#contenido')).toBeFocused();
  await page.locator('.organization-menu > summary').focus();
  expect(
    await page
      .locator('.organization-menu > summary')
      .evaluate((el) => getComputedStyle(el).outlineStyle),
  ).toBe('solid');
  await page.keyboard.press('Enter');
  await expect(page.getByLabel('Organización', { exact: true })).toBeVisible();
});

test('long names remain readable without page overflow at 360px', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${a}/liga-a`);
  await page.getByRole('link', { name: 'División Roble', exact: true }).click();
  await expect(
    page.getByRole('heading', {
      name: 'División Roble',
      exact: true,
      level: 1,
    }),
  ).toBeVisible();
  await expect(page).toHaveURL(roble);
  await page.locator('.team > span:last-child').evaluateAll((elements) =>
    elements.forEach((element) => {
      element.textContent =
        'Asociación Deportiva de Participantes del Barrio con un nombre extraordinariamente largo';
    }),
  );
  await expect(
    page.getByRole('table', { name: /Clasificación publicada/ }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  for (const id of ['contenido', 'informacion', 'temporadas'])
    await expect(page.locator(`#${id}`)).toHaveCount(1);
  await alignedScores(page);
  await page.screenshot({
    path: 'docs/validation/b05/regression/regression/regression/long-names-stress-360.png',
    fullPage: true,
  });
  expect(errors).toEqual([]);
});

for (const viewport of [
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1440, height: 900 },
]) {
  test(`original organizations and isolation at ${viewport.width}px`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    for (const [name, path] of [
      ['a-home', a],
      ['a-roble', roble],
      ['a-olmo', olmo],
      ['b-home', b],
      ['b-groups', groups],
      ['b-knockout', knockout],
      ['b-season2', '/o/demo-b/b-2099/liga-b'],
    ] as const) {
      await page.goto(path);
      await expect(
        page.getByRole('heading', { name: 'Próximos partidos' }),
      ).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
      ).toBe(true);
      expect(
        await page
          .locator('.portal')
          .evaluate((el) =>
            getComputedStyle(el).getPropertyValue('--accent').trim(),
          ),
      ).toBe(name.startsWith('a-') ? '#166348' : '#314ca0');
      if (name.startsWith('b-'))
        await expect(
          page.getByText('División Roble', { exact: true }),
        ).toHaveCount(0);
      await page.screenshot({
        path: `docs/validation/b05/regression/regression/regression/${name}-${viewport.width}.png`,
        fullPage: true,
        animations: 'disabled',
      });
    }
  });
}
