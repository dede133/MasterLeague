import { expect, test, type Page } from '@playwright/test';

const home = '/o/liga-del-parque/2026-27';
async function cupPhase(page: Page, phase: string) {
  await page.goto(`${home}/copa`);
  const href = await page
    .getByRole('navigation', { name: 'Fases', exact: true })
    .getByRole('link', { name: phase, exact: true })
    .getAttribute('href');
  expect(href).toBeTruthy();
  return href!;
}
test('B06 groups, participants, published/calculated standings, calendar and results', async ({
  page,
}) => {
  const base = await cupPhase(page, 'Fase de grupos');
  await page.goto(base);
  await expect(
    page.getByText('Clasificación a siguientes fases:', { exact: false }),
  ).toBeVisible();
  await page.getByText('Equipos participantes', { exact: false }).click();
  await expect(
    page.getByText('Atlético Albor · Grupo A', { exact: true }),
  ).toBeVisible();
  const groups = page.getByRole('navigation', { name: 'Grupos', exact: true });
  await groups.getByRole('link', { name: 'Grupo A', exact: true }).click();
  await expect(
    page.getByRole('heading', {
      name: 'Fase de grupos · Grupo A',
      level: 1,
      exact: true,
    }),
  ).toBeVisible();
  const groupA = new URL(page.url()).pathname;
  await page.goto(`${groupA}/clasificacion`);
  await expect(page.getByRole('table').first().locator('tbody tr')).toHaveCount(
    4,
  );
  await page.getByRole('link', { name: 'Calculada', exact: true }).click();
  await expect(page.getByRole('table').first().locator('tbody tr')).toHaveCount(
    4,
  );
  await page.goto(`${groupA}/calendario?jornada=todas`);
  await expect(page.locator('.match')).toHaveCount(6);
  await page.goto(`${groupA}/resultados?jornada=todas`);
  await expect(page.locator('.score.finished')).toHaveCount(6);
  await page
    .getByRole('navigation', { name: 'Grupos', exact: true })
    .getByRole('link', { name: 'Grupo B', exact: true })
    .click();
  await expect(page.locator('.score.finished')).toHaveCount(2); // default selected round after context change
  await expect(page.locator('main')).not.toContainText('Atlético Albor');
});

test('B06 knockout rounds, return legs, penalties, postponed and unresolved final', async ({
  page,
}) => {
  const base = await cupPhase(page, 'Eliminatorias');
  await page.goto(`${base}/cruces`);
  await expect(
    page.getByRole('region', { name: 'Cuartos de final', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText('2 encuentros · Clasificado: Atlético Albor'),
  ).toBeVisible();
  await expect(page.getByText('Encuentro 2', { exact: true })).toBeVisible();
  await expect(
    page.getByText('Penaltis: Racing del Puente 4 – Sporting Ladera 3', {
      exact: true,
    }),
  ).toBeVisible();
  await expect(page.locator('.match-status.postponed')).toHaveCount(1);
  await expect(
    page.getByText('Ganador semifinal A', { exact: true }).first(),
  ).toBeVisible();
  await expect(
    page.getByText('Pendiente de confirmar', { exact: false }),
  ).toHaveCount(5);
  await expect(
    page
      .getByRole('navigation', { name: 'Apartados de competición' })
      .getByRole('link', { name: 'Clasificación', exact: true }),
  ).toHaveCount(0);
  await page.goto(`${base}/calendario?jornada=todas`);
  await expect(page.locator('.match')).toHaveCount(8);
  await page
    .locator('.season-round')
    .first()
    .locator('summary')
    .first()
    .click();
  await expect(page.getByText('Penaltis:', { exact: false })).toBeVisible();
});

test('B06 documents open own HTML, committee, recognitions and contact channels', async ({
  page,
}) => {
  await page.goto(`${home}/documentos`);
  await expect(page.locator('article')).toHaveCount(4);
  await page
    .getByRole('link', {
      name: 'Reglamento de competición · ejemplo propio',
      exact: true,
    })
    .click();
  await expect(
    page.getByRole('heading', {
      name: 'Reglamento de competición',
      exact: true,
    }),
  ).toBeVisible();
  await expect(page.locator('main')).toContainText(
    'Documento sintético propio',
  );
  await page.goto(`${home}/comite`);
  await expect(page.locator('article')).toHaveCount(3);
  await page
    .getByRole('link', {
      name: 'Abrir Normativa específica de Copa · ejemplo propio',
      exact: true,
    })
    .click();
  await expect(
    page.getByRole('heading', { name: 'Normativa de Copa', exact: true }),
  ).toBeVisible();
  await page.goto(`${home}/copa/destacados`);
  await expect(page.getByText('Aina Ejemplo', { exact: true })).toBeVisible();
  await expect(page.getByText('Nil Ficticio', { exact: true })).toBeVisible();
  await page.goto(`${home}/informacion`);
  await expect(
    page.getByRole('link', {
      name: 'contacto@liga-del-parque.example',
      exact: true,
    }),
  ).toHaveAttribute('href', 'mailto:contacto@liga-del-parque.example');
  await expect(
    page.getByText('Dirección ficticia:', { exact: false }),
  ).toBeVisible();
  await expect(page.getByText('Instalaciones', { exact: true })).toBeVisible();
  await expect(page.locator('form')).toHaveCount(0);
});

test('B06 disciplinary filters persist, reject foreign values and preserve empty optional organization sections', async ({
  page,
}) => {
  await page.goto(`${home}/sanciones`);
  await expect(page.locator('article')).toHaveCount(3);
  const competition = page.getByLabel('Competición', { exact: true });
  const option = await competition
    .locator('option')
    .filter({ hasText: 'Copa del Parque' })
    .getAttribute('value');
  await competition.selectOption(option!);
  await page.getByRole('button', { name: 'Aplicar filtros' }).click();
  await expect(page.locator('article')).toHaveCount(1);
  const team = page.getByLabel('Equipo', { exact: true });
  const teamOption = await team
    .locator('option')
    .filter({ hasText: 'Atlético Albor' })
    .getAttribute('value');
  await team.selectOption(teamOption!);
  const round = page.getByLabel('Jornada', { exact: true });
  const roundOption = await round
    .locator('option')
    .last()
    .getAttribute('value');
  await round.selectOption(roundOption!);
  await page.getByRole('button', { name: 'Aplicar filtros' }).click();
  await expect(page).toHaveURL(/competicion=.*equipo=.*jornada=/);
  await page.reload();
  await expect(page.locator('article')).toHaveCount(1);
  await expect(page.locator('article')).toContainText(
    'Sin deducción de puntos',
  );
  await page.goto(
    `${home}/sanciones?equipo=00000000-0000-4000-8000-000000000001`,
  );
  await expect(
    page.getByRole('heading', { name: 'Selección no válida' }),
  ).toBeVisible();
  await page.goto('/o/demo-a/a-2099/sanciones');
  await expect(page.locator('article')).toHaveCount(0);
  await expect(
    page.getByRole('link', { name: 'Normativa propia de demo-a', exact: true }),
  ).toBeVisible();
  await expect(page.locator('main')).not.toContainText('Liga del Parque');
  await page.goto('/o/demo-b/b-2098/informacion');
  await expect(
    page.getByRole('link', { name: 'oficina@demo-b.example', exact: true }),
  ).toBeVisible();
  await expect(page.getByText('Teléfono', { exact: true })).toHaveCount(0);
  await page.locator('#informacion summary').click();
  await expect(
    page
      .locator('#informacion')
      .getByRole('link', { name: 'Jugadores destacados', exact: true }),
  ).toHaveCount(0);
});

for (const width of [390, 1440])
  test(`B06 functional screenshots ${width}px`, async ({ page }) => {
    test.setTimeout(60000);
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    const knockout = await cupPhase(page, 'Eliminatorias');
    for (const [label, path] of [
      ['cruces', `${knockout}/cruces`],
      ['documentos', `${home}/documentos`],
      ['comite', `${home}/comite`],
      ['sanciones', `${home}/sanciones`],
      ['informacion', `${home}/informacion`],
      ['destacados', `${home}/copa/destacados`],
    ]) {
      await page.goto(path!);
      await expect(page.locator('main h2').first()).toBeVisible();
      await expect(page.locator('select[aria-busy="true"]')).toHaveCount(0);
      await page.evaluate(() => document.fonts.ready);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      expect(
        await page
          .locator('a[href^="#"]')
          .evaluateAll((links) =>
            links.every(
              (link) =>
                !!document.getElementById(link.getAttribute('href')!.slice(1)),
            ),
          ),
      ).toBe(true);
      await page.screenshot({
        path: `docs/validation/b06/${label}-${width}.png`,
        fullPage: true,
        animations: 'disabled',
      });
    }
    expect(errors).toEqual([]);
  });
