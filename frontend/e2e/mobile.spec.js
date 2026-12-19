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

test('panel del Admin en celular: alertas filtradas y acceso directo para agendar', async ({ page }) => {
  await login(page, 'admin@refri.test');
  await expect(page.getByRole('heading', { name: 'Requiere atención' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Próximos turnos' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Ingresos por mes' })).toBeVisible();
  await expect(page.getByRole('progressbar')).toBeVisible();
  expect(await horizontalOverflow(page)).toEqual([]);

  await page.getByRole('link', { name: /Turnos por confirmar/ }).click();
  await expect(page.getByRole('tab', { name: /Por confirmar/ })).toHaveAttribute('aria-selected', 'true');
  await page.getByRole('navigation', { name: 'Navegación principal' }).getByRole('link', { name: 'Inicio' }).click();

  await page.getByRole('link', { name: /Repuestos con stock bajo/ }).click();
  await expect(page.getByRole('status')).toContainText('Mostrando 1 repuesto con menos de 5 unidades.');
  await expect(page.getByRole('heading', { name: 'Fusible stock bajo' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Capacitor 35uF' })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Visita técnica / diagnóstico' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Ver catálogo completo' }).click();
  await expect(page.getByRole('heading', { name: 'Visita técnica / diagnóstico' })).toBeVisible();
  await page.getByRole('navigation', { name: 'Navegación principal' }).getByRole('link', { name: 'Inicio' }).click();

  await page.getByRole('link', { name: /Agendar turno/ }).click();
  await expect(page.getByRole('heading', { name: 'Agendar Nuevo Turno Rápidamente (Llamada)' })).toBeVisible();
  expect(await horizontalOverflow(page)).toEqual([]);
});
