import bcrypt from 'bcrypt';
import request from 'supertest';
import { sequelize, User } from '../src/models/index.js';
import { runMigrations } from '../src/migrations.js';
import { createApp } from '../src/app.js';

export const PASSWORD = 'Prueba123';
export const ADMIN_EMAIL = 'admin@refri.test';

// Borra y recrea todas las tablas, y deja un Admin listo para usar
export const resetDb = async () => {
  if (!/_test$/.test(process.env.DB_NAME || '')) throw new Error('resetDb solo corre sobre una base *_test');
  await sequelize.sync({ force: true });
  await runMigrations();
  await User.create({ name: 'Admin', email: ADMIN_EMAIL, password: await bcrypt.hash(PASSWORD, 4), role: 'Admin' });
};

// Cliente HTTP de la API con atajos para el token
export const createClient = () => {
  const { app, server, io } = createApp();
  const http = request(app);

  const call = (method, path, body, token) => {
    let req = http[method](`/api${path}`);
    if (token) req = req.set('Authorization', `Bearer ${token}`);
    return body !== undefined ? req.send(body) : req;
  };

  const api = {
    app, server, io,
    raw: http,
    get: (path, token) => call('get', path, undefined, token),
    post: (path, body, token) => call('post', path, body ?? {}, token),
    put: (path, body, token) => call('put', path, body ?? {}, token),
    delete: (path, token) => call('delete', path, undefined, token),
    upload: (path, token) => {
      let req = http.post(`/api${path}`);
      if (token) req = req.set('Authorization', `Bearer ${token}`);
      return req;
    },
    // Devuelve { token, user }
    login: async (email, password = PASSWORD) => {
      const res = await call('post', '/auth/login', { email, password });
      if (res.status !== 200) throw new Error(`Login de ${email} falló: ${res.status} ${JSON.stringify(res.body)}`);
      return res.body;
    },
    createStaff: async (adminToken, { name, email, role = 'Technician' }) => {
      const res = await call('post', '/users', { name, email, password: PASSWORD, role }, adminToken);
      if (res.status !== 201) throw new Error(`Alta de ${email} falló: ${res.status} ${JSON.stringify(res.body)}`);
      return api.login(email);
    },
    registerClient: async ({ name, email, phone, address }) => {
      const res = await call('post', '/auth/register', { name, email, password: PASSWORD, phone, address });
      if (res.status !== 201) throw new Error(`Registro de ${email} falló: ${res.status} ${JSON.stringify(res.body)}`);
      return api.login(email);
    }
  };
  return api;
};

// Fecha futura: dentro de `days` días a las `hour`:`minute` (hora local)
export const future = (days = 1, hour = 10, minute = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
};

// PNG válido de 1x1
export const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

export const closeDb = () => sequelize.close();
