import { chromium } from 'playwright-core';
const F = 'http://localhost:4173';
const API = 'http://localhost:5000/api';
const OUT = process.argv[2];
const browser = await chromium.launch({ channel: 'msedge', headless: true });
let pass = 0, fail = 0;
const check = (n, ok, info = '') => { ok ? pass++ : fail++; console.log(`${ok ? 'OK  ' : 'FAIL'} ${n}${ok ? '' : '  -> ' + JSON.stringify(info).slice(0, 300)}`); };
const api = async (m, p, body, t) => (await (await fetch(API + p, { method: m, headers: { 'Content-Type': 'application/json', ...(t ? { Authorization: 'Bearer ' + t } : {}) }, body: body ? JSON.stringify(body) : undefined })).json());
const A = (await api('POST', '/auth/login', { email: 'admin@refri.test', password: 'Prueba123' })).token;

const newPage = async () => {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 860 } });
  const page = await ctx.newPage();
  page.jsErr = [];
  page.on('pageerror', e => page.jsErr.push(e.message));
  page.on('dialog', d => d.accept());
  return page;
};
const login = async (page, email) => {
  await page.goto(F + '/login');
  await page.fill('input[type=email]', email);
  await page.fill('input[type=password]', 'Prueba123');
  await Promise.all([page.waitForURL('**/dashboard'), page.click('button[type=submit]')]);
  await page.waitForTimeout(800);
};
const toasts = (p) => p.locator('.Toastify__toast').allInnerTexts();

// ---------- Reserva y consulta públicas ----------
{
  const p = await newPage();
  await p.goto(F + '/reservar');
  const form = p.locator('form').first();
  await form.locator('select').nth(0).selectOption({ index: 2 });
  await form.locator('select').nth(1).selectOption('11:00');
  const inputs = form.locator('input[type=text]');
  await inputs.nth(0).fill('Laura Web');
  await inputs.nth(1).fill('351 999-8877');
  await inputs.nth(2).fill('San Martín 50');
  await form.locator('select').nth(2).selectOption('Lavarropas no centrifuga');
  await p.click('text=Finalizar Solicitud de Turno');
  await p.waitForTimeout(800);
  const clients = await (await fetch(API + '/clients', { headers: { Authorization: 'Bearer ' + A } })).json();
  check('Reserva web crea la ficha del cliente con su turno', clients.some(c => c.name === 'Laura Web' && c.Appointments.length === 1));

  await p.fill('input[placeholder="Tu nombre"]', 'Pablo');
  await p.fill('textarea[placeholder^="Mensaje"]', '¿Cargan gas R22?');
  await p.click('text=Enviar Mensaje');
  await p.waitForTimeout(500);
  check('Consulta sin teléfono ni email: pide un dato de contacto', (await toasts(p)).some(t => t.includes('teléfono o un email')), await toasts(p));
  await p.fill('input[placeholder="Teléfono / WhatsApp"]', '3514443333');
  await p.click('text=Enviar Mensaje');
  await p.waitForTimeout(700);
  check('Consulta con teléfono se envía', (await toasts(p)).some(t => t.includes('Mensaje enviado')), await toasts(p));
}

// ---------- Admin: dashboard, finanzas, meta ----------
const admin = await newPage();
await login(admin, 'admin@refri.test');
check('Admin ve la consulta con su teléfono en el panel', await admin.locator('text=¿Cargan gas R22?').count() === 1 && await admin.locator('a[href="tel:3514443333"]').count() === 1);
await admin.locator('button:has-text("Marcar leída")').first().click();
await admin.waitForTimeout(500);
check('Marcar consulta como leída', await admin.locator('text=¿Cargan gas R22?').count() === 0);
const dashRevenue = (await admin.locator('.stat-value').nth(3).innerText()).trim();
await admin.locator('button:has-text("Ocultar de la web")').first().click();
await admin.waitForTimeout(500);
const pub = await (await fetch(API + '/reviews')).json();
check('Admin oculta la reseña desde el panel → desaparece de la landing', pub.length === 0, pub);
await admin.screenshot({ path: `${OUT}/f1_admin_inbox.png`, fullPage: true });

await admin.goto(F + '/finances'); await admin.waitForTimeout(900);
const finCard = admin.locator('.glass-panel', { hasText: 'Facturado este mes' }).first();
const finRevenue = (await finCard.locator('h2').innerText()).trim();
check('Dashboard y Finanzas muestran el mismo "Facturado este mes"', dashRevenue === finRevenue, [dashRevenue, finRevenue]);
await admin.locator('button[title], button').filter({ has: admin.locator('svg.lucide-pen-line, svg.lucide-edit-3, svg.lucide-pencil-line') }).first().click().catch(async () => {
  await admin.locator('text=Meta de Facturación').locator('..').locator('button').first().click();
});
await admin.waitForTimeout(300);
const goalInput = admin.locator('input[type=number]').first();
await goalInput.fill('2500000');
await goalInput.press('Enter');
await admin.waitForTimeout(700);
const other = await newPage();
await login(other, 'admin@refri.test');
await other.goto(F + '/finances'); await other.waitForTimeout(900);
check('Meta mensual guardada en la base (se ve desde otro navegador)', await other.locator('text=$2.500.000').count() >= 1, await other.locator('text=Objetivo').allInnerTexts());

// ---------- Equipo ----------
await admin.goto(F + '/team'); await admin.waitForTimeout(600);
await admin.click('text=Agregar integrante');
const tf = admin.locator('form').first();
await tf.locator('input').nth(0).fill('Sofía Técnica');
await tf.locator('input').nth(1).fill('sofia@refri.test');
await tf.locator('input').nth(2).fill('Prueba123');
await admin.click('text=Crear usuario');
await admin.waitForTimeout(800);
check('Admin da de alta un técnico desde la interfaz', await admin.locator('td', { hasText: 'sofia@refri.test' }).count() === 1);

// ---------- Clientes: editar ----------
await admin.goto(F + '/clients'); await admin.waitForTimeout(700);
await admin.fill('input[placeholder^="Buscar"]', 'Laura');
await admin.locator('tr', { hasText: 'Laura Web' }).locator('button:has-text("Ver Historial")').click();
await admin.click('button:has-text("Editar")');
const phoneInput = admin.locator('label:has-text("Teléfono") + input');
await phoneInput.fill('351 111-2222');
await admin.click('text=Guardar cambios');
await admin.waitForTimeout(700);
check('Editar teléfono del cliente desde su ficha', await admin.locator('text=351 111-2222').count() >= 1);
await admin.keyboard.press('Escape');

// ---------- Técnico pide stock; Admin aprueba ----------
const tec = await newPage();
await login(tec, 'tec1@refri.test');
await tec.goto(F + '/catalog'); await tec.waitForTimeout(700);
await tec.locator('.glass-panel', { hasText: 'Bomba de desagote' }).last().locator('button:has-text("Ver Detalles")').click();
await tec.locator('label:has-text("Cantidad a Solicitar") + input').fill('4');
await tec.click('text=Enviar Solicitud al Administrador');
await tec.waitForTimeout(800);
check('Técnico envía pedido de reposición', (await toasts(tec)).some(t => t.includes('Pedido enviado')), await toasts(tec));

await admin.goto(F + '/catalog'); await admin.waitForTimeout(900);
check('Admin ve el pedido del técnico en su pantalla', await admin.locator('text=Martín Gómez').count() >= 1);
const stockBefore = (await api('GET', '/catalog', null, A)).find(c => c.name === 'Bomba de desagote').stock;
await admin.locator('button:has-text("Aprobar")').first().click();
await admin.waitForTimeout(900);
const stockAfter = (await api('GET', '/catalog', null, A)).find(c => c.name === 'Bomba de desagote').stock;
check('Aprobar suma el stock', stockAfter === stockBefore + 4, [stockBefore, stockAfter]);

// ---------- Órdenes: editar ítems ----------
await admin.goto(F + '/works'); await admin.waitForTimeout(800);
await admin.locator('button[title="Ver Detalles"]').first().click();
await admin.waitForTimeout(400);
const totalBefore = await admin.locator('text=Total de ítems').innerText();
const optVal = await admin.locator('select[aria-label="Agregar ítem del catálogo"] option', { hasText: 'Limpieza integral split' }).getAttribute('value');
await admin.selectOption('select[aria-label="Agregar ítem del catálogo"]', optVal);
await admin.click('button:has-text("Agregar")');
await admin.click('button:has-text("Guardar ítems")');
await admin.waitForTimeout(900);
const totalAfter = await admin.locator('text=Total de ítems').innerText();
check('Agregar un ítem a una orden existente recalcula el total', totalBefore !== totalAfter && (await toasts(admin)).some(t => t.includes('Ítems actualizados')), [totalBefore, totalAfter]);
await admin.screenshot({ path: `${OUT}/f1_work_items.png` });

const errs = [admin, tec, other].flatMap(p => p.jsErr);
check('Sin errores de JavaScript', errs.length === 0, errs);
await browser.close();
console.log(`\nResultado Fase 1 UI: ${pass} OK, ${fail} fallidos`);
