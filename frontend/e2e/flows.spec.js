import { test, expect } from '@playwright/test';
import { login, toast } from './helpers.js';

// Flujos principales de cada rol, en orden (comparten la base de datos cargada por backend/tests/e2e-server.js)
test.describe.configure({ mode: 'serial' });

test('la landing muestra sus secciones y lleva a reservar', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#servicios')).toBeVisible();
  await expect(page.locator('#contacto')).toBeAttached();
  await page.getByRole('link', { name: 'Pedir turno', exact: true }).first().click();
  await expect(page).toHaveURL(/\/reservar/);
});

test('el técnico cierra una visita en curso con repuestos', async ({ page }) => {
  await login(page, 'tec@refri.test');
  await expect(page.getByRole('heading', { name: 'Mi Agenda de Visitas' })).toBeVisible();
  await expect(page.getByText('Próximas visitas (2)')).toBeVisible();

  await page.getByRole('button', { name: 'Completar y Reportar' }).click();
  await page.getByPlaceholder('Ej: LG, Samsung').fill('LG');
  await page.getByPlaceholder('Explica detalladamente la intervención...').fill('Se destapó el desagote.');
  await page.getByLabel('Ítem del catálogo').selectOption({ label: 'Visita técnica / diagnóstico ($15.000)' });
  await page.getByRole('button', { name: 'Añadir', exact: true }).click();
  await expect(page.locator('.item-list')).toContainText('Visita técnica / diagnóstico (x1)');
  await page.getByRole('button', { name: 'Finalizar y Guardar Reporte' }).click();

  await expect(toast(page)).toContainText('Servicio cerrado');
  await expect(page.getByText('Próximas visitas (1)')).toBeVisible();
  await page.getByRole('button', { name: /Ver historial/ }).click();
  await expect(page.locator('.appt-card').filter({ hasText: 'Completado' })).toHaveCount(1);
});

test('el cliente pide una visita y la cancela', async ({ page }) => {
  await login(page, 'ana@refri.test');
  await page.getByRole('button', { name: /Solicitar Visita Técnica/ }).click();

  const date = new Date(Date.now() + 3 * 86400000);
  date.setHours(11, 0, 0, 0);
  const local = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}T11:00`;
  await page.locator('input[type=datetime-local]').fill(local);
  await page.locator('.modal-card select').selectOption('Lavarropas no centrifuga');
  await page.getByRole('button', { name: 'Solicitar Turno' }).click();
  await expect(toast(page)).toContainText('Turno solicitado');

  const card = page.locator('.appt-card').filter({ hasText: 'Lavarropas no centrifuga' });
  await expect(card).toContainText('Solicitado');
  await card.getByRole('button', { name: 'Cancelar Solicitud' }).click();
  await page.getByRole('button', { name: 'Sí, cancelar' }).click();
  await expect(toast(page)).toContainText('Turno cancelado');
  await expect(card).toHaveCount(0);
});

test('el cliente califica el servicio completado', async ({ page }) => {
  await login(page, 'ana@refri.test');
  await page.getByRole('button', { name: /Ver historial/ }).click();
  await page.getByRole('button', { name: /Calificar Servicio/ }).click();
  await page.getByRole('radio', { name: '4 estrellas' }).click();
  await page.getByRole('button', { name: 'Enviar Calificación' }).click();
  await expect(toast(page)).toContainText('Muchas gracias');
  await expect(page.getByText('Ya calificaste este servicio')).toBeVisible();
});

test('el admin ve el panel y edita precio y stock del catálogo', async ({ page }) => {
  await login(page, 'admin@refri.test');
  await expect(page.locator('.stat-card').filter({ hasText: 'Facturado este mes' })).toContainText('$15.000');

  await page.goto('/catalog');
  const card = page.locator('.catalog-card').filter({ hasText: 'Capacitor 35uF' });
  await card.getByRole('button', { name: 'Ver Detalles' }).click();
  await page.getByRole('button', { name: 'Editar ítem' }).click();
  await page.getByLabel('Precio ($)').fill('13500');
  await page.getByLabel('Stock (unidades)').fill('9');
  await page.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(toast(page)).toContainText('Ítem actualizado');
  await page.getByRole('button', { name: 'Cerrar', exact: true }).click();
  await expect(card).toContainText('$13.500');
  await expect(card).toContainText('Stock: 9 u.');
});

test('el admin agenda un turno por teléfono con autocompletado de cliente', async ({ page }) => {
  await login(page, 'admin@refri.test');
  await page.goto('/appointments');
  await page.getByRole('button', { name: 'Agendar turno' }).click();
  await page.getByLabel('Día').selectOption({ index: 3 });
  await page.getByLabel('Hora').selectOption('17:00');
  await page.getByLabel('Nombre del cliente').fill('Ana');
  await page.getByRole('option', { name: /Ana Rodríguez/ }).click();
  await expect(page.getByLabel('Celular')).toHaveValue('+54 9 351 600-1111');
  await page.locator('form select').nth(3).selectOption('Split no enciende / no responde');
  await page.getByRole('button', { name: 'Guardar Turno en Agenda' }).click();
  await expect(page.locator('tbody tr').filter({ hasText: 'Split no enciende' })).toHaveCount(1);
});

test('el admin abre el detalle de la orden y descarga el PDF', async ({ page }) => {
  await login(page, 'admin@refri.test');
  await page.goto('/works');
  await page.getByRole('button', { name: 'Ver detalles' }).first().click();
  await expect(page.locator('.progress-step.done')).toHaveCount(3);
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Descargar PDF' }).click();
  expect((await download).suggestedFilename()).toMatch(/\.pdf$/);
});

test('el técnico ve solo a sus clientes', async ({ page }) => {
  await login(page, 'tec@refri.test');
  await page.goto('/clients');
  await expect(page.locator('tbody tr').filter({ hasText: 'Ana Rodríguez' })).toHaveCount(1);
  await expect(page.locator('tbody tr').filter({ hasText: 'Roberto Sosa' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Nuevo Cliente' })).toHaveCount(0);
});

test('el admin registra un movimiento de caja y se refleja en el balance', async ({ page }) => {
  await login(page, 'admin@refri.test');
  await page.goto('/finances');
  await page.getByRole('button', { name: 'Registrar' }).click();
  await page.getByLabel('Descripción / Detalle').fill('Compra de gas');
  await page.getByLabel('Monto ($)').fill('5000');
  await page.getByLabel('Tipo de Movimiento').selectOption('Egreso');
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect(page.locator('tbody tr').filter({ hasText: 'Compra de gas' })).toContainText('-$5.000');
  await expect(page.locator('.kpi-mini').filter({ hasText: 'Balance Neto' })).toContainText('$10.000');
});

test('olvidé mi contraseña: el admin genera una temporal y el cliente la cambia', async ({ page, context }) => {
  await page.goto('/login');
  await page.getByRole('button', { name: '¿Olvidaste tu contraseña?' }).click();
  await expect(page.getByText('Pedile al taller una contraseña temporal')).toBeVisible();

  await login(page, 'admin@refri.test');
  await page.goto('/clients');
  await page.locator('tbody tr').filter({ hasText: 'Ana Rodríguez' }).click();
  await page.getByRole('button', { name: 'Resetear contraseña de Ana Rodríguez' }).click();
  await page.getByRole('button', { name: 'Generar contraseña' }).click();
  const temporary = (await page.locator('.temp-password').innerText()).trim();
  expect(temporary).toMatch(/^[A-Za-z2-9]{10}$/);
  await expect(page.getByRole('link', { name: 'Enviar por WhatsApp' })).toHaveAttribute('href', /wa\.me\/5493516001111/);

  await context.clearCookies();
  await page.evaluate(() => localStorage.clear());
  await page.goto('/login');
  await page.locator('input[type=email]').fill('ana@refri.test');
  await page.locator('input[type=password]').fill(temporary);
  await page.locator('button[type=submit]').click();
  await expect(page).toHaveURL(/\/dashboard/);

  await page.getByRole('button', { name: 'Mi cuenta' }).click();
  await page.getByLabel('Contraseña actual').fill(temporary);
  await page.getByLabel('Contraseña nueva', { exact: true }).fill('AnaNueva2026');
  await page.getByLabel('Repetir contraseña nueva').fill('AnaNueva2026');
  await page.getByRole('button', { name: 'Guardar contraseña' }).click();
  await expect(toast(page)).toContainText('Contraseña actualizada');

  // La sesión sigue activa con el token nuevo
  await page.reload();
  await expect(page.getByRole('heading', { name: /Hola, Ana/ })).toBeVisible();
});
