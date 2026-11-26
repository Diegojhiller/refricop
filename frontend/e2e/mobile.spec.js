import { test, expect } from '@playwright/test';
import { login, horizontalOverflow } from './helpers.js';

// En celular nada debe desbordar el ancho de la pantalla
for (const path of ['/', '/reservar', '/login']) {
  test(`sin desborde horizontal en ${path}`, async ({ page }) => {
    await page.goto(path);
    await page.waitForLoadState('networkidle');
    expect(await horizontalOverflow(page)).toEqual([]);
  });
}

test('panel del técnico en celular: barra inferior visible y sin desborde', async ({ page }) => {
  await login(page, 'tec@refri.test');
  await expect(page.locator('.bottom-nav-item').first()).toBeVisible();
  expect(await horizontalOverflow(page)).toEqual([]);
});
