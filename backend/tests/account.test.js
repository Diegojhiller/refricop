import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { User } from '../src/models/index.js';
import { resetDb, createClient, closeDb, future, PASSWORD, ADMIN_EMAIL } from './helpers.js';

// Contraseñas, sesiones y clientes visibles por el técnico (Fase 4)
const api = createClient();
let A, admin, T1, T2, ana, beto;

beforeAll(async () => {
  await resetDb();
  admin = await api.login(ADMIN_EMAIL);
  A = admin.token;
  T1 = await api.createStaff(A, { name: 'Tec Uno', email: 't1@x.com' });
  T2 = await api.createStaff(A, { name: 'Tec Dos', email: 't2@x.com' });
  ana = await api.registerClient({ name: 'Ana', email: 'ana@x.com', phone: '3511111111', address: 'Calle A 1' });
  beto = await api.registerClient({ name: 'Beto', email: 'beto@x.com', phone: '3512222222', address: 'Calle B 2' });
  await api.post('/appointments', { date: future(1, 10), notes: 'Split', clientId: ana.user.clientId, technicianId: T1.user.id }, A);
  await api.post('/appointments', { date: future(1, 10), notes: 'Lavarropas', clientId: beto.user.clientId, technicianId: T2.user.id }, A);
});

afterAll(closeDb);

describe('cambiar la propia contraseña', () => {
  it('pide la contraseña actual correcta y una nueva válida', async () => {
    expect((await api.put('/auth/password', { currentPassword: 'Incorrecta1', newPassword: 'NuevaClave123' }, ana.token)).status).toBe(400);
    expect((await api.put('/auth/password', { currentPassword: PASSWORD, newPassword: 'corta' }, ana.token)).status).toBe(400);
    expect((await api.put('/auth/password', { currentPassword: PASSWORD, newPassword: PASSWORD }, ana.token)).status).toBe(400);
    expect((await api.put('/auth/password', { currentPassword: PASSWORD, newPassword: 'x' })).status).toBe(401);
  });

  it('cambia la contraseña, devuelve una sesión nueva y cierra las anteriores', async () => {
    const res = await api.put('/auth/password', { currentPassword: PASSWORD, newPassword: 'NuevaClave123' }, ana.token);
    expect(res.status).toBe(200);
    expect(res.body.token).toBeTruthy();
    expect(res.body.user.clientId).toBe(ana.user.clientId);

    expect((await api.get('/appointments', res.body.token)).status).toBe(200);
    expect((await api.get('/appointments', ana.token)).status).toBe(401);
    expect((await api.post('/auth/login', { email: 'ana@x.com', password: PASSWORD })).status).toBe(401);
    ana = await api.login('ana@x.com', 'NuevaClave123');
  });
});

describe('reseteo de contraseña por el Admin', () => {
  it('solo el Admin puede resetear, y no su propia cuenta', async () => {
    expect((await api.post(`/users/${beto.user.id}/reset-password`, {}, T1.token)).status).toBe(403);
    expect((await api.post(`/users/${beto.user.id}/reset-password`, {}, beto.token)).status).toBe(403);
    expect((await api.post(`/users/${admin.user.id}/reset-password`, {}, A)).status).toBe(400);
    expect((await api.post('/users/9999/reset-password', {}, A)).status).toBe(404);
  });

  it('genera una contraseña temporal que funciona y cierra las sesiones del usuario', async () => {
    const res = await api.post(`/users/${beto.user.id}/reset-password`, {}, A);
    expect(res.status).toBe(200);
    expect(res.body.email).toBe('beto@x.com');
    expect(res.body.temporaryPassword).toMatch(/^[A-Za-z2-9]{10}$/);

    expect((await api.get('/appointments', beto.token)).status).toBe(401);
    expect((await api.post('/auth/login', { email: 'beto@x.com', password: PASSWORD })).status).toBe(401);
    beto = await api.login('beto@x.com', res.body.temporaryPassword);
    expect((await api.get('/appointments', beto.token)).status).toBe(200);
  });
});

describe('sesiones validadas contra la base', () => {
  it('si el Admin le quita el rol a alguien, su token deja de tener permisos al instante', async () => {
    const intruder = await api.createStaff(A, { name: 'Sospechoso', email: 'sus@x.com', role: 'Admin' });
    expect((await api.get('/users', intruder.token)).status).toBe(200);
    await User.update({ role: 'Client' }, { where: { id: intruder.user.id } });
    expect((await api.get('/users', intruder.token)).status).toBe(403);
  });

  it('un usuario borrado no puede seguir usando su token', async () => {
    const temp = await api.createStaff(A, { name: 'Temporal', email: 'temp@x.com' });
    await User.destroy({ where: { id: temp.user.id } });
    expect((await api.get('/appointments', temp.token)).status).toBe(401);
  });
});

describe('clientes visibles por el técnico', () => {
  it('el técnico ve solo a sus clientes y solo sus turnos', async () => {
    const res = await api.get('/clients', T1.token);
    expect(res.status).toBe(200);
    expect(res.body.map(c => c.name)).toEqual(['Ana']);
    expect(res.body[0].Appointments.every(a => a.technicianId === T1.user.id)).toBe(true);
    expect(res.body[0].User).toBeUndefined();
  });

  it('el Admin ve a todos e incluye si tienen cuenta', async () => {
    const res = await api.get('/clients', A);
    expect(res.body.map(c => c.name).sort()).toEqual(['Ana', 'Beto']);
    expect(res.body.find(c => c.name === 'Beto').User.email).toBe('beto@x.com');
  });

  it('el técnico no edita clientes ajenos ni da de alta clientes sueltos', async () => {
    expect((await api.put(`/clients/${beto.user.clientId}`, { address: 'hack' }, T1.token)).status).toBe(403);
    expect((await api.put(`/clients/${ana.user.clientId}`, { address: 'Calle A 2' }, T1.token)).status).toBe(200);
    expect((await api.post('/clients', { name: 'Nuevo', phone: '3513333333', address: 'X' }, T1.token)).status).toBe(403);
  });

  it('el técnico puede agendar a un cliente nuevo cargando sus datos', async () => {
    const res = await api.post('/appointments', { date: future(2, 15), notes: 'nuevo', clientName: 'Carla', clientPhone: '3514444444', clientAddress: 'Calle C' }, T1.token);
    expect(res.status).toBe(201);
    expect((await api.get('/clients', T1.token)).body.map(c => c.name)).toContain('Carla');
  });
});
