// API para los tests E2E del frontend (Playwright).
// Borra la base de pruebas, carga datos de ejemplo y escucha en E2E_PORT (5055 por defecto).
// Uso: lo arranca frontend/playwright.config.js; no correr contra una base real.
import { resetDb, createClient, future, ADMIN_EMAIL } from './helpers.js';

const port = Number(process.env.E2E_PORT || 5055);
await resetDb();

const api = createClient();
const A = (await api.login(ADMIN_EMAIL)).token;
const tech = await api.createStaff(A, { name: 'Martín Gómez', email: 'tec@refri.test' });
const ana = await api.registerClient({ name: 'Ana Rodríguez', email: 'ana@refri.test', phone: '+54 9 351 600-1111', address: 'Bv. San Juan 450, Córdoba' });

const catalog = [
  ['Capacitor 35uF', 'Aire Split', 12000, 4],
  ['Fusible stock bajo', 'Aire Ventana', 4000, 3],
  ['Visita técnica / diagnóstico', 'General', 15000, 0]
];
for (const [name, category, defaultPrice, stock] of catalog) {
  await api.post('/catalog', { name, category, defaultPrice, stock }, A);
}

// Una visita confirmada para el técnico y otra ya iniciada
await api.post('/appointments', { date: future(1, 10), notes: 'Split no enfría / no calienta', clientId: ana.user.clientId, technicianId: tech.user.id, equipmentBrand: 'BGH' }, A);
const started = (await api.post('/appointments', { date: future(1, 15), notes: 'Split pierde agua (gotea por dentro)', clientId: ana.user.clientId, technicianId: tech.user.id }, A)).body;
await api.put(`/appointments/${started.id}`, { status: 'En Curso' }, tech.token);

// Un cliente que no es del técnico (reserva pública sin técnico asignado)
await api.post('/appointments/book', { date: future(2, 9), clientName: 'Roberto Sosa', clientPhone: '351 444-5555', clientAddress: 'Duarte Quirós 900', notes: 'Split hace un ruido extraño o vibra' });

api.server.listen(port, '127.0.0.1', () => console.log(`API E2E lista en http://127.0.0.1:${port}`));
