import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { resetDb, createClient, closeDb, future, ADMIN_EMAIL } from './helpers.js';

// Ataques que la Fase 0 cerró: todos deben fallar
const api = createClient();
let A, T1, T2, CA, CB, apA, apB, apT1, cat, mo, work1;

beforeAll(async () => {
  await resetDb();
  A = (await api.login(ADMIN_EMAIL)).token;
  T1 = await api.createStaff(A, { name: 'Tec Uno', email: 't1@x.com' });
  T2 = await api.createStaff(A, { name: 'Tec Dos', email: 't2@x.com' });
  CA = await api.registerClient({ name: 'Cliente A', email: 'ca@x.com', phone: '3511111111', address: 'Calle A 1' });
  CB = await api.registerClient({ name: 'Cliente B', email: 'cb@x.com', phone: '3512222222', address: 'Calle B 2' });

  apA = (await api.post('/appointments', { date: future(), notes: 'Lavarropas' }, CA.token)).body;
  apB = (await api.post('/appointments', { date: future(), notes: 'Split' }, CB.token)).body;
  apT1 = (await api.post('/appointments', { date: future(), notes: 'Split no enfria', clientId: CA.user.clientId, technicianId: T1.user.id }, A)).body;
  cat = (await api.post('/catalog', { name: 'Capacitor', defaultPrice: 5000, category: 'Aire Split', stock: 3 }, A)).body;
  mo = (await api.post('/catalog', { name: 'Mano de obra', defaultPrice: 15000, category: 'General' }, A)).body;
});

afterAll(closeDb);

describe('registro y login', () => {
  it('el registro público con role=Admin crea solo un Cliente', async () => {
    const res = await api.post('/auth/register', { name: 'Hacker', email: 'h@x.com', password: 'Prueba123', role: 'Admin' });
    expect(res.status).toBe(201);
    const { user, token } = await api.login('h@x.com');
    expect(user.role).toBe('Client');
    expect((await api.post('/users', { name: 'X', email: 'x2@x.com', password: 'Prueba123', role: 'Admin' }, token)).status).toBe(403);
  });

  it('el login responde igual exista o no el email', async () => {
    const missing = await api.post('/auth/login', { email: 'nadie@x.com', password: 'Prueba123' });
    const wrong = await api.post('/auth/login', { email: 'ca@x.com', password: 'Incorrecta1' });
    expect(missing.status).toBe(401);
    expect(wrong.status).toBe(401);
    expect(missing.body.message).toBe(wrong.body.message);
  });

  it('rechaza contraseñas cortas y datos inválidos sin filtrar detalles internos', async () => {
    expect((await api.post('/auth/register', { name: 'Corto', email: 'c@x.com', password: '1' })).status).toBe(400);
    const res = await api.post('/auth/register', { name: 'z' });
    expect(res.status).toBe(400);
    expect(JSON.stringify(res.body)).not.toContain('stack');
    expect((await api.post('/auth/login', { email: { a: 1 }, password: 'x' })).status).toBe(400);
  });

  it('JSON malformado devuelve 400', async () => {
    const res = await api.raw.post('/api/auth/login').set('Content-Type', 'application/json').send('{malformado');
    expect(res.status).toBe(400);
  });
});

describe('turnos: permisos por rol', () => {
  it('un cliente no puede pasar su turno a otro, asignarse técnico ni completarlo', async () => {
    expect((await api.put(`/appointments/${apA.id}`, { clientId: CB.user.clientId }, CA.token)).status).toBe(403);
    expect((await api.put(`/appointments/${apA.id}`, { technicianId: T1.user.id }, CA.token)).status).toBe(403);
    expect((await api.put(`/appointments/${apA.id}`, { status: 'Completado' }, CA.token)).status).toBe(403);
  });

  it('un cliente no puede tocar el turno de otro', async () => {
    expect((await api.put(`/appointments/${apB.id}`, { status: 'Cancelado' }, CA.token)).status).toBe(403);
  });

  it('un técnico no edita, borra ni reasigna turnos ajenos', async () => {
    expect((await api.put(`/appointments/${apT1.id}`, { status: 'Completado', notes: 'hack' }, T2.token)).status).toBe(403);
    expect((await api.delete(`/appointments/${apT1.id}`, T1.token)).status).toBe(403);
    expect((await api.put(`/appointments/${apT1.id}`, { technicianId: T2.user.id }, T1.token)).status).toBe(403);
  });

  it('un técnico solo ve sus turnos', async () => {
    const res = await api.get('/appointments', T2.token);
    expect(res.body.every(a => a.technicianId === T2.user.id)).toBe(true);
  });
});

describe('formularios públicos', () => {
  it('la reserva pública ignora técnico y estado: queda Solicitado', async () => {
    const res = await api.post('/appointments/book', { date: future(2), clientName: 'Spam', clientPhone: '3513333333', clientAddress: 'Calle 3', technicianId: 1, status: 'Confirmado' });
    expect(res.status).toBe(201);
    expect(res.body.status).toBe('Solicitado');
  });

  it('rechaza reservas con fecha inválida o en el pasado', async () => {
    expect((await api.post('/appointments/book', { date: 'no-es-fecha' })).status).toBe(400);
    expect((await api.post('/appointments/book', { date: '2020-01-01T10:00:00Z', clientName: 'Pasado', clientPhone: '3513333333', clientAddress: 'Calle 3' })).status).toBe(400);
  });

  it('una consulta pública no puede marcarse como leída sola', async () => {
    expect((await api.post('/queries', { name: 'x', message: 'hola que tal', read: true })).status).toBe(201);
    const qs = await api.get('/queries', A);
    expect(qs.body[0].read).toBe(false);
  });
});

describe('órdenes: precios y stock', () => {
  it('rechaza una orden sin stock suficiente', async () => {
    const res = await api.post('/works', { appointmentId: apT1.id, equipmentType: 'Aire Split', status: 'Finalizado', items: [{ serviceCatalogId: cat.id, quantity: 5 }] }, T1.token);
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/Stock insuficiente/);
  });

  it('rechaza precios negativos', async () => {
    const res = await api.post('/works', { appointmentId: apT1.id, equipmentType: 'Aire Split', items: [{ serviceCatalogId: cat.id, quantity: 1, priceApplied: -1000 }] }, T1.token);
    expect(res.status).toBe(400);
  });

  it('el técnico no puede fijar precios: se usa el del catálogo y se descuenta stock', async () => {
    const res = await api.post('/works', {
      appointmentId: apT1.id, equipmentType: 'Aire Split', status: 'Finalizado',
      items: [{ serviceCatalogId: cat.id, quantity: 2, priceApplied: 1 }, { serviceCatalogId: mo.id, quantity: 1 }]
    }, T1.token);
    expect(res.status).toBe(201);
    expect(Number(res.body.totalCost)).toBe(25000);
    work1 = res.body;
    const catalog = (await api.get('/catalog', A)).body;
    expect(catalog.find(c => c.id === cat.id).stock).toBe(1);
  });

  it('no permite una segunda orden para el mismo turno', async () => {
    expect((await api.post('/works', { appointmentId: apT1.id, equipmentType: 'Aire Split', items: [] }, A)).status).toBe(409);
  });

  it('un técnico no crea ni ve órdenes de turnos ajenos', async () => {
    expect((await api.post('/works', { appointmentId: apA.id, equipmentType: 'Aire Split', items: [] }, T2.token)).status).toBe(403);
    expect((await api.get('/works', T2.token)).body).toHaveLength(0);
  });

  it('solo el Admin cambia el costo total, y nunca a un valor negativo', async () => {
    expect((await api.put(`/works/${work1.id}`, { totalCost: 1 }, T1.token)).status).toBe(403);
    expect((await api.put(`/works/${work1.id}`, { totalCost: 25000, diagnosis: 'Capacitor cambiado' }, T1.token)).status).toBe(200);
    expect((await api.put(`/works/${work1.id}`, { totalCost: -5 }, A)).status).toBe(400);
    expect((await api.post('/finances/transactions', { description: 'x', amount: -100, type: 'Ingreso' }, A)).status).toBe(400);
  });
});

describe('reseñas', () => {
  it('una sola reseña por turno completado, con puntaje de 1 a 5', async () => {
    expect((await api.post('/reviews', { rating: 5, comment: 'Excelente', appointmentId: apT1.id }, CA.token)).status).toBe(201);
    expect((await api.post('/reviews', { rating: 1, comment: 'spam', appointmentId: apT1.id }, CA.token)).status).toBe(409);
    expect((await api.post('/reviews', { rating: 1, comment: 'sin turno' }, CA.token)).status).toBe(400);
    expect((await api.post('/reviews', { rating: 9, appointmentId: apT1.id }, CA.token)).status).toBe(400);
  });

  it('las reseñas públicas no exponen el clientId', async () => {
    const res = await api.get('/reviews');
    expect(res.body).toHaveLength(1);
    expect(res.body[0].clientId).toBeUndefined();
  });

  it('el cliente ve su reseña dentro del turno', async () => {
    const res = await api.get('/appointments', CA.token);
    expect(res.body.find(a => a.id === apT1.id)?.Review?.rating).toBe(5);
  });
});

describe('cabeceras y rutas', () => {
  it('helmet activo y sin x-powered-by', async () => {
    const res = await api.get('/health');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('ruta inexistente devuelve 404 en JSON', async () => {
    const res = await api.get('/nope');
    expect(res.status).toBe(404);
    expect(res.body.message).toBeTruthy();
  });

  it('el alta de clientes ignora un userId inyectado', async () => {
    const res = await api.post('/clients', { name: 'Nuevo', phone: '3519999999', address: 'Calle 9', email: '', userId: 1 }, A);
    expect(res.status).toBe(201);
    expect(res.body.userId ?? null).toBeNull();
  });

  it('el técnico no ve finanzas', async () => {
    expect((await api.get('/finances', T1.token)).status).toBe(403);
  });
});
