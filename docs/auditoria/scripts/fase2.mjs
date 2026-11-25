import { chromium } from 'playwright-core';
const F = 'http://localhost:4173';
const API = 'http://localhost:5000/api';
const OUT = process.argv[2];
const browser = await chromium.launch({ channel: 'msedge', headless: true });
let pass = 0, fail = 0;
const check = (n, ok, info = '') => { ok ? pass++ : fail++; console.log(`${ok ? 'OK  ' : 'FAIL'} ${n}${ok ? '' : '  -> ' + JSON.stringify(info).slice(0, 300)}`); };
const DESK = { width: 1366, height: 860 }, MOB = { width: 390, height: 844 };

const newPage = async (vp = DESK, mobile = false) => {
  const ctx = await browser.newContext({ viewport: vp, isMobile: mobile, hasTouch: mobile });
  const page = await ctx.newPage();
  page.nativeDialogs = []; page.jsErr = []; page.api401 = [];
  page.on('dialog', d => { page.nativeDialogs.push(d.message()); d.accept(); });
  page.on('pageerror', e => page.jsErr.push(e.message));
  return page;
};
const login = async (page, email) => {
  await page.goto(F + '/login');
  await page.fill('input[type=email]', email);
  await page.fill('input[type=password]', 'Prueba123');
  await Promise.all([page.waitForURL('**/dashboard'), page.click('button[type=submit]')]);
  await page.waitForTimeout(700);
};
// Elementos que se salen del ancho de la pantalla (desborde horizontal real)
const overflowing = (page) => page.evaluate(() => {
  const w = window.innerWidth;
  return [...document.querySelectorAll('body *')]
    .filter(el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.right > w + 1 && getComputedStyle(el).position !== 'fixed'; })
    .slice(0, 3).map(el => `${el.tagName}.${el.className}`.slice(0, 60));
});
const toastText = (page) => page.locator('.Toastify__toast').allInnerTexts();
const apiCount = async (path, token) => (await (await fetch(API + path, { headers: { Authorization: 'Bearer ' + token } })).json()).length;
const adminToken = (await (await fetch(API + '/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'admin@refri.test', password: 'Prueba123' }) })).json()).token;

// ---------- Landing ----------
for (const [name, vp, mob] of [['escritorio', DESK, false], ['celular', MOB, true]]) {
  const p = await newPage(vp, mob);
  await p.goto(F + '/');
  await p.waitForTimeout(800);
  check(`Landing ${name}: sin desborde horizontal`, (await overflowing(p)).length === 0, await overflowing(p));
  check(`Landing ${name}: botón "Pedir turno" visible`, await p.locator('nav >> text=Pedir turno').isVisible());
  await p.screenshot({ path: `${OUT}/f2_landing_${name}.png`, fullPage: true });
}
{
  const p = await newPage();
  await p.goto(F + '/');
  check('Landing: secciones Servicios / Cómo funciona / Contacto', await p.locator('#servicios').count() === 1 && await p.locator('#como-funciona').count() === 1 && await p.locator('#contacto').count() === 1);
  check('Landing: muestra la reseña real', await p.locator('text=Vinieron puntuales').count() === 1);
  const deadLinks = await p.locator('a[href="#privacidad"], a[href="#terminos"]').count();
  check('Landing: sin links muertos (#privacidad, #terminos)', deadLinks === 0, deadLinks);
}
{
  const p = await newPage(MOB, true);
  await p.goto(F + '/reservar');
  await p.waitForTimeout(500);
  check('Reservar celular: sin desborde horizontal', (await overflowing(p)).length === 0, await overflowing(p));
}

// ---------- Tema ----------
{
  const p = await newPage();
  await login(p, 'admin@refri.test');
  await p.click('button[aria-label="Cambiar a modo claro"]');
  await p.reload(); await p.waitForTimeout(800);
  check('Tema claro se recuerda al recargar', await p.evaluate(() => document.documentElement.classList.contains('light-theme')));
  const color = await p.locator('.stat-value').first().evaluate(el => getComputedStyle(el).color);
  const fill = await p.locator('.stat-value').first().evaluate(el => getComputedStyle(el).webkitTextFillColor);
  check('KPIs legibles en modo claro (texto oscuro, sin degradado transparente)', color === 'rgb(15, 23, 42)' && fill !== 'rgba(0, 0, 0, 0)', [color, fill]);
  await p.screenshot({ path: `${OUT}/f2_admin_dashboard_light.png` });
  await p.click('button[aria-label="Cambiar a modo oscuro"]');

  // Marca: una sola vez visible en escritorio
  const visibleBrands = await p.locator('.brand-mark:visible').count();
  check('Escritorio: la marca aparece una sola vez', visibleBrands === 1, visibleBrands);
  check('Dashboard admin: columna Técnico muestra el nombre real', await p.locator('td', { hasText: 'Martín Gómez' }).count() > 0);
  check('Dashboard admin: KPI renombrado a "Facturado este mes"', await p.locator('text=Facturado este mes').count() === 1);
  await p.screenshot({ path: `${OUT}/f2_admin_dashboard_dark.png` });

  // Login con sesión activa redirige al panel
  await p.goto(F + '/login'); await p.waitForTimeout(400);
  check('/login con sesión iniciada lleva al panel', p.url().endsWith('/dashboard'), p.url());

  // Filtros de turnos
  await p.goto(F + '/appointments'); await p.waitForTimeout(800);
  const rowsActive = await p.locator('tbody tr').count();
  await p.click('button[role=tab]:has-text("Completados")'); await p.waitForTimeout(200);
  const rowsDone = await p.locator('tbody tr').count();
  check('Turnos: pestañas Activos / Completados filtran la lista', rowsActive === 4 && rowsDone === 1, [rowsActive, rowsDone]);
  check('Turnos: badge "Completado" en verde (estilo unificado)', await p.locator('.status-badge.status-success').count() >= 1);

  // Diálogo de confirmación propio: Volver no borra, Eliminar sí
  await p.click('button[role=tab]:has-text("Activos")');
  const before = await apiCount('/appointments', adminToken);
  await p.locator('button[title="Eliminar Turno"]').first().click();
  check('Eliminar abre diálogo propio (no window.confirm)', await p.locator('[role=alertdialog]').isVisible() && p.nativeDialogs.length === 0, p.nativeDialogs);
  await p.click('[role=alertdialog] button:has-text("Volver")');
  check('"Volver" no elimina nada', await apiCount('/appointments', adminToken) === before);
  await p.locator('button[title="Eliminar Turno"]').first().click();
  await p.click('[role=alertdialog] button:has-text("Eliminar")');
  await p.waitForTimeout(800);
  check('"Eliminar" borra y muestra toast de éxito', await apiCount('/appointments', adminToken) === before - 1 && (await toastText(p)).some(t => t.includes('eliminado')), await toastText(p));

  // Doble clic en guardar: un solo turno creado
  await p.click('text=Agendar turno');
  const form = p.locator('form').first();
  await form.locator('select').nth(0).selectOption({ index: 3 });
  await form.locator('select').nth(1).selectOption('16:00');
  await p.fill('input[placeholder="Escribe el nombre del cliente..."]', 'Cliente Doble Click');
  await p.fill('input[placeholder="Celular"]', '3511234567');
  await p.fill('input[placeholder="Domicilio / Localidad"]', 'Calle 123');
  await form.locator('select').nth(3).selectOption('Lavarropas no centrifuga');
  const n0 = await apiCount('/appointments', adminToken);
  const btn = p.locator('text=Guardar Turno en Agenda');
  await btn.click(); await btn.click({ force: true }).catch(() => {}); await btn.click({ force: true }).catch(() => {});
  await p.waitForTimeout(1200);
  check('Triple clic en "Guardar" crea un solo turno', await apiCount('/appointments', adminToken) === n0 + 1, (await apiCount('/appointments', adminToken)) - n0);
  check('Sin window.alert en toda la sesión de admin', p.nativeDialogs.length === 0, p.nativeDialogs);
  check('Admin: sin errores de JavaScript', p.jsErr.length === 0, p.jsErr);
}

// ---------- Rutas por rol ----------
{
  const p = await newPage();
  await login(p, 'ana@refri.test');
  for (const r of ['/finances', '/works', '/clients', '/appointments']) {
    await p.goto(F + r); await p.waitForTimeout(400);
    check(`Cliente en ${r} vuelve a su panel`, p.url().endsWith('/dashboard'), p.url());
  }
  check('Cliente: sin campana de notificaciones', await p.locator('button[aria-label="Notificaciones"]').count() === 0);
  check('Cliente: historial oculto por defecto, con botón para verlo', await p.locator('text=Ver historial').count() === 1 && await p.locator('text=Ya calificaste').count() === 0);
  await p.click('text=Ver historial');
  check('Cliente: al abrir el historial aparece su servicio calificado', await p.locator('text=Ya calificaste').count() === 1);
  await p.screenshot({ path: `${OUT}/f2_cliente_dashboard.png`, fullPage: true });

  const t = await newPage();
  await login(t, 'tec1@refri.test');
  await t.goto(F + '/finances'); await t.waitForTimeout(400);
  check('Técnico en /finances vuelve a su panel', t.url().endsWith('/dashboard'), t.url());
  const firstCard = await t.locator('.quick-action-card').first().innerText();
  check('Agenda técnico: primero la próxima visita, sin completados', !firstCard.includes('Completado') && await t.locator('.quick-action-card:has-text("Completado")').count() === 0, firstCard.slice(0, 80));
  check('Agenda técnico: título "Próximas visitas"', await t.locator('text=Próximas visitas').count() === 1);
}

// ---------- Celular: sin footer encima de la barra inferior ----------
{
  const p = await newPage(MOB, true);
  await login(p, 'tec1@refri.test');
  const footers = await p.locator('footer:visible').count();
  check('Celular: no hay footer fijo en el panel', footers === 0, footers);
  check('Celular: barra inferior visible', await p.locator('.mobile-bottom-nav').isVisible());
  check('Celular: panel sin desborde horizontal', (await overflowing(p)).length === 0, await overflowing(p));
  await p.screenshot({ path: `${OUT}/f2_tec_mobile.png` });
  await p.goto(F + '/appointments'); await p.waitForTimeout(600);
  check('Celular /appointments sin desborde', (await overflowing(p)).length === 0, await overflowing(p));
  await p.screenshot({ path: `${OUT}/f2_tec_mobile_turnos.png` });
}

// ---------- Sesión vencida ----------
{
  const p = await newPage();
  await login(p, 'admin@refri.test');
  // Token con firma inválida (simula sesión vencida/revocada en el servidor)
  await p.evaluate(() => { const t = localStorage.getItem('ref_token'); localStorage.setItem('ref_token', t.slice(0, -4) + 'AAAA'); });
  await p.goto(F + '/works');
  await p.waitForURL('**/login**', { timeout: 5000 }).catch(() => {});
  await p.waitForTimeout(600);
  check('Sesión inválida: vuelve al login con aviso', p.url().includes('/login') && (await toastText(p)).some(t => t.includes('sesión venció')), [p.url(), await toastText(p)]);
}

await browser.close();
console.log(`\nResultado Fase 2: ${pass} OK, ${fail} fallidos`);
