import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { resetDb, createClient, closeDb, future, ADMIN_EMAIL } from './helpers.js';

// Reglas de negocio de la Fase 1
const api = createClient();
let A, T1, pedro, cap, gas, mo;

beforeAll(async () => {
  await resetDb();
  A = (await api.login(ADMIN_EMAIL)).token;
  T1 = await api.createStaff(A, { name: 'Tec Uno', email: 't1@x.com' });
});

afterAll(closeDb);

const getClients = async () => (await api.get('/clients', A)).body;
const getCatalog = async () => (await api.get('/catalog', A)).body;
const stockOf = (catalog, id) => catalog.find(c => c.id === id).stock;

describe('vinculación de clientes', () => {
  it('la reserva pública crea la ficha del cliente y vincula el turno', async () => {
    await api.post('/appointments/book', { date: future(2, 10), clientName: 'Pedro Web', clientPhone: '+54 9 351 777-1234', clientAddress: 'Calle Web 1', notes: 'Split' });
    pedro = (await getClients()).find(c => c.name === 'Pedro Web');
    expect(pedro.Appointments).toHaveLength(1);
  });

  it('el mismo teléfono escrito distinto usa la misma ficha', async () => {
    await api.post('/appointments/book', { date: future(3, 10), clientName: 'Pedro W.', clientPhone: '351 7771234', clientAddress: 'Calle Web 1', notes: 'Lavarropas' });
    const clients = await getClients();
    expect(clients.filter(c => c.name.startsWith('Pedro'))).toHaveLength(1);
    expect(clients.find(c => c.name === 'Pedro Web').Appointments).toHaveLength(2);
  });

  it('un turno manual sin cliente elegido crea y vincula la ficha', async () => {
    const res = await api.post('/appointments', { date: future(4, 10), notes: 'manual', clientName: 'Nuevo Manual', clientPhone: '3518889999', clientAddress: 'Calle M' }, A);
    expect(res.status).toBe(201);
    expect((await getClients()).some(c => c.name === 'Nuevo Manual' && c.id === res.body.clientId)).toBe(true);
  });
});

describe('editar y borrar clientes', () => {
  it('edita un cliente sin permitir inyectar userId', async () => {
    const res = await api.put(`/clients/${pedro.id}`, { phone: '+54 9 351 777-0000', userId: 99 }, A);
    expect(res.status).toBe(200);
    expect(res.body.phone).toBe('+54 9 351 777-0000');
    expect(res.body.userId ?? null).toBeNull();
  });

  it('no borra un cliente con turnos', async () => {
    expect((await api.delete(`/clients/${pedro.id}`, A)).status).toBe(409);
  });

  it('solo el Admin borra clientes sin turnos', async () => {
    const solo = (await api.post('/clients', { name: 'Sin Turnos', phone: '3510000001', address: 'X 1' }, A)).body;
    expect((await api.delete(`/clients/${solo.id}`, T1.token)).status).toBe(403);
    expect((await api.delete(`/clients/${solo.id}`, A)).status).toBe(200);
  });
});

describe('agenda sin superposiciones', () => {
  it('un técnico no puede tener dos visitas a menos de 1 hora', async () => {
    const a1 = (await api.post('/appointments', { date: future(5, 10), notes: 'a1', clientId: pedro.id, technicianId: T1.user.id }, A)).body;
    const clash = await api.post('/appointments', { date: future(5, 10, 30), notes: 'a2', clientId: pedro.id, technicianId: T1.user.id }, A);
    expect(clash.status).toBe(409);
    expect(clash.body.message).toMatch(/otra visita/);

    const a3 = await api.post('/appointments', { date: future(5, 11), notes: 'a3', clientId: pedro.id, technicianId: T1.user.id }, A);
    expect(a3.status).toBe(201);

    expect((await api.put(`/appointments/${a3.body.id}`, { date: future(5, 10, 15) }, A)).status).toBe(409);
    await api.put(`/appointments/${a1.id}`, { status: 'Cancelado' }, A);
    expect((await api.put(`/appointments/${a3.body.id}`, { date: future(5, 10, 15) }, A)).status).toBe(200);
  });
});

describe('órdenes de trabajo', () => {
  let work, apX;

  beforeAll(async () => {
    cap = (await api.post('/catalog', { name: 'Capacitor', defaultPrice: 10000, category: 'Aire Split', stock: 5 }, A)).body;
    gas = (await api.post('/catalog', { name: 'Gas', defaultPrice: 30000, category: 'Aire Split', stock: 5 }, A)).body;
    mo = (await api.post('/catalog', { name: 'Mano de obra', defaultPrice: 15000, category: 'General' }, A)).body;
    apX = (await api.post('/appointments', { date: future(6, 9), notes: 'x', clientId: pedro.id, technicianId: T1.user.id }, A)).body;
    work = (await api.post('/works', { appointmentId: apX.id, equipmentType: 'Aire Split', status: 'En Progreso', items: [{ serviceCatalogId: cap.id, quantity: 2 }] }, T1.token)).body;
  });

  it('una orden en progreso no tiene fecha de facturación', () => {
    expect(work.finishedAt ?? null).toBeNull();
  });

  it('editar los ítems recalcula el total y ajusta el stock', async () => {
    const res = await api.put(`/works/${work.id}/items`, { items: [{ serviceCatalogId: cap.id, quantity: 1 }, { serviceCatalogId: gas.id, quantity: 1 }, { serviceCatalogId: mo.id, quantity: 1 }] }, T1.token);
    expect(res.status).toBe(200);
    expect(Number(res.body.totalCost)).toBe(55000);
    expect(res.body.RepairItems).toHaveLength(3);
    const catalog = await getCatalog();
    expect(stockOf(catalog, cap.id)).toBe(4);
    expect(stockOf(catalog, gas.id)).toBe(4);
  });

  it('una edición sin stock suficiente se revierte entera', async () => {
    const res = await api.put(`/works/${work.id}/items`, { items: [{ serviceCatalogId: gas.id, quantity: 9 }] }, T1.token);
    expect(res.status).toBe(400);
    const catalog = await getCatalog();
    expect(stockOf(catalog, cap.id)).toBe(4);
    expect(stockOf(catalog, gas.id)).toBe(4);
  });

  it('el precio que fija el Admin se conserva cuando el técnico re-guarda', async () => {
    expect(Number((await api.put(`/works/${work.id}/items`, { items: [{ serviceCatalogId: gas.id, quantity: 1, priceApplied: 1 }] }, A)).body.totalCost)).toBe(1);
    expect(Number((await api.put(`/works/${work.id}/items`, { items: [{ serviceCatalogId: gas.id, quantity: 2 }] }, T1.token)).body.totalCost)).toBe(2);
  });

  it('finalizar registra finishedAt, completa el turno y no cambia al editar', async () => {
    const done = await api.put(`/works/${work.id}`, { status: 'Finalizado' }, T1.token);
    expect(done.status).toBe(200);
    expect(done.body.finishedAt).toBeTruthy();
    const appts = (await api.get('/appointments', A)).body;
    expect(appts.find(a => a.id === apX.id).status).toBe('Completado');

    const edited = await api.put(`/works/${work.id}`, { diagnosis: 'editado después' }, A);
    expect(Math.abs(new Date(edited.body.finishedAt) - new Date(done.body.finishedAt))).toBeLessThan(1000);

    const reopened = await api.put(`/works/${work.id}`, { status: 'En Progreso' }, A);
    expect(reopened.body.finishedAt ?? null).toBeNull();
    await api.put(`/works/${work.id}`, { status: 'Finalizado' }, A);
  });

  it('el catálogo se puede editar (precio y stock) solo por el Admin', async () => {
    expect((await api.put(`/catalog/${cap.id}`, { defaultPrice: 12000 }, T1.token)).status).toBe(403);
    const res = await api.put(`/catalog/${cap.id}`, { defaultPrice: 12000, stock: 7 }, A);
    expect(res.status).toBe(200);
    expect(Number(res.body.defaultPrice)).toBe(12000);
    expect(res.body.stock).toBe(7);
    expect((await api.put(`/catalog/${cap.id}`, { stock: -1 }, A)).status).toBe(400);
    await api.put(`/catalog/${cap.id}`, { stock: 4 }, A);
  });

  it('editar solo el precio no pisa la categoría ni el stock', async () => {
    const res = await api.put(`/catalog/${cap.id}`, { defaultPrice: 10000 }, A);
    expect(res.status).toBe(200);
    expect(res.body.category).toBe('Aire Split');
    expect(res.body.stock).toBe(4);
  });
});

describe('finanzas unificadas', () => {
  it('dashboard y finanzas muestran los mismos números', async () => {
    await api.post('/finances/transactions', { description: 'Cobro extra', amount: 5000, type: 'Ingreso' }, A);
    await api.post('/finances/transactions', { description: 'Compra', amount: 3000, type: 'Egreso' }, A);
    const fin = (await api.get('/finances', A)).body;
    const stats = (await api.get('/dashboard/stats', A)).body;
    expect(fin.month.income).toBe(5002);
    expect(fin.month.net).toBe(2002);
    expect(fin.historicNet).toBe(2002);
    expect(stats.estimatedRevenue).toBe(fin.month.income);
    expect(stats.monthlyTrend).toHaveLength(6);
    expect(stats.monthlyTrend.at(-1).income).toBe(stats.estimatedRevenue);

    const previousDate = new Date();
    previousDate.setDate(15);
    previousDate.setMonth(previousDate.getMonth() - 1);
    previousDate.setHours(12, 0, 0, 0);
    const previousMonth = `${previousDate.getFullYear()}-${String(previousDate.getMonth() + 1).padStart(2, '0')}`;
    const previousMonthIncome = stats.monthlyTrend.find(item => item.month === previousMonth).income;
    await api.post('/finances/transactions', {
      description: 'Ingreso de mes anterior',
      amount: 1234,
      type: 'Ingreso',
      date: previousDate.toISOString()
    }, A);
    const updatedStats = (await api.get('/dashboard/stats', A)).body;
    expect(updatedStats.monthlyTrend.find(item => item.month === previousMonth).income).toBe(previousMonthIncome + 1234);
    expect(updatedStats.monthlyTrend.at(-1).income).toBe(updatedStats.estimatedRevenue);
  });

  it('la meta mensual se guarda en la base y solo la cambia el Admin', async () => {
    expect((await api.put('/settings/monthly-goal', { value: 2000000 }, A)).status).toBe(200);
    expect((await api.get('/finances', A)).body.monthlyGoal).toBe(2000000);
    expect((await api.get('/dashboard/stats', A)).body.monthlyGoal).toBe(2000000);
    expect((await api.put('/settings/monthly-goal', { value: 5 }, T1.token)).status).toBe(403);
  });
});

describe('pedidos de stock', () => {
  it('el técnico pide, solo el Admin aprueba (una vez) y el stock se suma', async () => {
    const created = await api.post('/stock-requests', { serviceCatalogId: cap.id, quantity: 10, notes: 'urgente' }, T1.token);
    expect(created.status).toBe(201);
    expect(created.body.status).toBe('Pendiente');
    expect(created.body.requester.name).toBe('Tec Uno');
    const id = created.body.id;

    expect((await api.get('/stock-requests', A)).body.some(r => r.id === id)).toBe(true);
    expect((await api.put(`/stock-requests/${id}/approve`, {}, T1.token)).status).toBe(403);
    expect((await api.put(`/stock-requests/${id}/approve`, {}, A)).status).toBe(200);
    expect(stockOf(await getCatalog(), cap.id)).toBe(14);
    expect((await api.put(`/stock-requests/${id}/approve`, {}, A)).status).toBe(409);
  });

  it('no se pide stock de mano de obra', async () => {
    expect((await api.post('/stock-requests', { serviceCatalogId: mo.id, quantity: 1 }, T1.token)).status).toBe(400);
  });
});

describe('catálogo, consultas, reseñas y personal', () => {
  it('no se borra un ítem usado en órdenes, sí uno sin uso', async () => {
    expect((await api.delete(`/catalog/${gas.id}`, A)).status).toBe(409);
    const tmp = (await api.post('/catalog', { name: 'Temporal', defaultPrice: 1, category: 'General' }, A)).body;
    expect((await api.delete(`/catalog/${tmp.id}`, A)).status).toBe(200);
  });

  it('las consultas guardan el teléfono y se marcan como leídas', async () => {
    await api.post('/queries', { name: 'Ana', phone: '3511112222', message: 'Hacen instalaciones?' });
    const q = (await api.get('/queries', A)).body[0];
    expect(q.phone).toBe('3511112222');
    expect((await api.put(`/queries/${q.id}`, { read: true }, A)).body.read).toBe(true);
  });

  it('el Admin oculta reseñas de la landing pero las sigue viendo', async () => {
    const CR = await api.registerClient({ name: 'Cli Rev', email: 'rev@x.com', phone: '3512223333', address: 'R 1' });
    const ap = (await api.post('/appointments', { date: future(7, 9), notes: 'r', clientId: CR.user.clientId, technicianId: T1.user.id }, A)).body;
    await api.put(`/appointments/${ap.id}`, { status: 'Completado' }, A);
    const rev = (await api.post('/reviews', { rating: 2, comment: 'regular', appointmentId: ap.id }, CR.token)).body.review;

    expect((await api.put(`/reviews/${rev.id}`, { showOnLanding: false }, A)).status).toBe(200);
    expect((await api.get('/reviews')).body.every(r => r.id !== rev.id)).toBe(true);
    expect((await api.get('/reviews/all', A)).body.some(r => r.id === rev.id)).toBe(true);
  });

  it('solo el Admin lista el personal y nunca se devuelven contraseñas', async () => {
    const res = await api.get('/users', A);
    expect(res.status).toBe(200);
    expect(res.body.some(u => u.email === 't1@x.com')).toBe(true);
    expect(res.body.every(u => !u.password)).toBe(true);
    expect((await api.get('/users', T1.token)).status).toBe(403);
  });
});

describe('resumen operativo del Admin', () => {
  it('muestra pendientes de atención y no cuenta turnos cancelados en los de hoy', async () => {
    const before = (await api.get('/dashboard/stats', A)).body;
    const date = new Date();
    const appointment = await api.post('/appointments', {
      date: date.toISOString(),
      notes: 'Turno para validar el resumen',
      clientId: pedro.id
    }, A);
    expect(appointment.status).toBe(201);

    await api.post('/queries', { name: 'Consulta panel', message: 'Mensaje pendiente' });
    const item = (await api.post('/catalog', {
      name: 'Repuesto stock bajo',
      defaultPrice: 100,
      category: 'Aire Split',
      stock: 4
    }, A)).body;
    await api.post('/stock-requests', { serviceCatalogId: item.id, quantity: 2 }, T1.token);

    const withPending = (await api.get('/dashboard/stats', A)).body;
    expect(withPending.appointmentsTodayCount).toBe(before.appointmentsTodayCount + 1);
    expect(withPending.pendingAppointmentsCount).toBe(before.pendingAppointmentsCount + 1);
    expect(withPending.unreadQueriesCount).toBe(before.unreadQueriesCount + 1);
    expect(withPending.pendingStockRequestsCount).toBe(before.pendingStockRequestsCount + 1);
    expect(withPending.lowStockCount).toBe(before.lowStockCount + 1);

    expect((await api.put(`/appointments/${appointment.body.id}`, { status: 'Cancelado' }, A)).status).toBe(200);
    const afterCancel = (await api.get('/dashboard/stats', A)).body;
    expect(afterCancel.appointmentsTodayCount).toBe(before.appointmentsTodayCount);
    expect(afterCancel.pendingAppointmentsCount).toBe(before.pendingAppointmentsCount);
  });
});
