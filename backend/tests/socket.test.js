import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { io as connect } from 'socket.io-client';
import { resetDb, createClient, closeDb, future, ADMIN_EMAIL } from './helpers.js';

// Avisos en tiempo real: solo personal autenticado, y cada técnico solo recibe lo suyo
const api = createClient();
let url, A, T1, T2, CB;
const sockets = [];

const open = (token) => new Promise((resolve) => {
  const socket = connect(url, { auth: { token }, reconnection: false, transports: ['websocket'] });
  const received = [];
  socket.on('nueva_reserva', d => received.push(d));
  socket.on('connect', () => resolve({ socket, received, connected: true }));
  socket.on('connect_error', () => resolve({ socket, received, connected: false }));
  sockets.push(socket);
});

const wait = (ms) => new Promise(r => setTimeout(r, ms));

beforeAll(async () => {
  await resetDb();
  await new Promise(r => api.server.listen(0, '127.0.0.1', r));
  url = `http://127.0.0.1:${api.server.address().port}`;
  A = (await api.login(ADMIN_EMAIL)).token;
  T1 = await api.createStaff(A, { name: 'Tec Uno', email: 't1@x.com' });
  T2 = await api.createStaff(A, { name: 'Tec Dos', email: 't2@x.com' });
  CB = await api.registerClient({ name: 'Cliente B', email: 'cb@x.com', phone: '3512222222', address: 'Calle B 2' });
});

afterAll(async () => {
  sockets.forEach(s => s.close());
  api.io.close();
  await closeDb();
});

describe('socket de reservas', () => {
  it('rechaza conexiones sin token', async () => {
    expect((await open(undefined)).connected).toBe(false);
  });

  it('reparte cada aviso solo a quien corresponde', async () => {
    const [admin, t1, t2, client] = await Promise.all([open(A), open(T1.token), open(T2.token), open(CB.token)]);
    expect(admin.connected && t1.connected && t2.connected).toBe(true);

    await api.post('/appointments/book', { date: future(3), clientName: 'Juana Perez', clientPhone: '3515551234', clientAddress: 'Av. Siempreviva 742' });
    await api.post('/appointments', { date: future(4), notes: 'para t1', clientId: CB.user.clientId, technicianId: T1.user.id }, A);
    await wait(500);

    expect(admin.received).toHaveLength(2);
    expect(t1.received.map(d => d.notes)).toEqual(['para t1']);
    expect(t2.received).toHaveLength(0);
    expect(client.received).toHaveLength(0);
  });
});
