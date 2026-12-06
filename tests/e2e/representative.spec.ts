import { expect, test } from '@playwright/test';
const home = '/o/liga-del-parque/2026-27';
for (const viewport of [
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1440, height: 900 },
  { width: 1920, height: 1080 },
]) {
  test(`representative sports experience ${viewport.width}px`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    const shot = async (name: string) => {
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
      ).toBe(true);
      await page.screenshot({
        path: `docs/validation/b05/regression/regression/${name}-${viewport.width}.png`,
        fullPage: true,
        animations: 'disabled',
      });
      if (['home', 'second', 'context-menu', 'original-a'].includes(name))
        await page.screenshot({
          path: `docs/validation/b05/regression/regression/${name}-${viewport.width}-viewport.png`,
          fullPage: false,
          animations: 'disabled',
        });
    };
    await page.goto(home);
    await expect(
      page.getByRole('heading', { name: 'Partidos', exact: true, level: 1 }),
    ).toBeVisible();
    await shot('home');
    await page
      .getByRole('link', { name: 'Segunda División', exact: true })
      .click();
    await expect(
      page.getByRole('heading', { name: 'Segunda División', level: 1 }),
    ).toBeVisible();
    await expect(
      page
        .getByRole('table', { name: /Clasificación publicada/ })
        .locator('tbody tr'),
    ).toHaveCount(11);
    await expect(page.getByRole('note')).toContainText(
      '3 partidos sin finalizar en este corte.',
    );
    await expect(page.locator('#encuentros .match')).toHaveCount(5);
    await expect(page.locator('#resultados .match')).toHaveCount(5);
    await expect(page.locator('.match-status.postponed')).toHaveCount(3);
    await expect(
      page.locator('#encuentros .match-status').filter({ hasText: 'Sin hora' }),
    ).toHaveCount(1);
    if (viewport.width === 390) {
      expect(
        await page
          .locator('#encuentros .match')
          .first()
          .evaluate((el) => el.getBoundingClientRect().top),
      ).toBeLessThan(400);
    }
    await shot('second');
    await page.locator('#encuentros').screenshot({
      path: `docs/validation/b05/regression/regression/upcoming-${viewport.width}.png`,
    });
    await page.locator('#resultados').screenshot({
      path: `docs/validation/b05/regression/regression/results-${viewport.width}.png`,
    });
    await page.locator('.standings-panel').screenshot({
      path: `docs/validation/b05/regression/regression/standings-${viewport.width}.png`,
    });
    await page.locator('.organization-menu > summary').click();
    await expect(
      page.getByLabel('Organización', { exact: true }),
    ).toBeVisible();
    await shot('context-menu');
    await page.locator('.organization-menu > summary').click();
    await page
      .getByRole('link', { name: 'Primera División', exact: true })
      .click();
    await expect(
      page.getByRole('heading', { name: 'Primera División', level: 1 }),
    ).toBeVisible();
    await shot('division-navigation');
    await page
      .getByRole('link', { name: 'Tercera División', exact: true })
      .click();
    await expect(
      page.getByRole('heading', { name: 'Tercera División', level: 1 }),
    ).toBeVisible();
    await page
      .getByRole('link', { name: 'Copa del Parque', exact: true })
      .click();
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
    await page
      .getByRole('navigation', { name: 'Fases', exact: true })
      .getByRole('link', { name: 'Eliminatorias', exact: true })
      .click();
    await expect(
      page.getByText('Ganador cuartos A', { exact: true }),
    ).toBeVisible();
    await page.locator('.organization-menu > summary').click();
    await page
      .getByLabel('Organización', { exact: true })
      .selectOption('/o/demo-a');
    await expect(page.getByLabel('Temporada', { exact: true })).toHaveValue(
      '/o/demo-a/a-2099',
    );
    await expect(page.getByText('Unión Mirador', { exact: true })).toHaveCount(
      0,
    );
    await page
      .getByRole('link', { name: 'División Roble', exact: true })
      .click();
    await expect(
      page.getByRole('heading', { name: 'División Roble', level: 1 }),
    ).toBeVisible();
    await shot('original-a');
    await expect(page.getByRole('note')).toContainText(
      '1 fila publicada necesita revisión.',
    );
    await page.locator('.standings-panel').screenshot({
      path: `docs/validation/b05/regression/regression/original-a-standings-${viewport.width}.png`,
    });
    expect(errors).toEqual([]);
  });
}
