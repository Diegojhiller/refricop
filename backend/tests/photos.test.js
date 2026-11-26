import fs from 'fs';
import path from 'path';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { resetDb, createClient, closeDb, future, PNG, ADMIN_EMAIL } from './helpers.js';
import { UPLOAD_DIR } from '../src/services/photoStorage.js';

// Fotos de las órdenes con almacenamiento local (sin CLOUDINARY_URL)
const api = createClient();
let A, T1, T2, work;

const filesOnDisk = () => fs.readdirSync(UPLOAD_DIR);

beforeAll(async () => {
  await resetDb();
  fs.rmSync(UPLOAD_DIR, { recursive: true, force: true });
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  A = (await api.login(ADMIN_EMAIL)).token;
  T1 = await api.createStaff(A, { name: 'Tec Uno', email: 't1@x.com' });
  T2 = await api.createStaff(A, { name: 'Tec Dos', email: 't2@x.com' });
  const client = (await api.post('/clients', { name: 'Cliente', phone: '3511234567', address: 'Calle 1' }, A)).body;
  const appt = (await api.post('/appointments', { date: future(), notes: 'Split', clientId: client.id, technicianId: T1.user.id }, A)).body;
  work = (await api.post('/works', { appointmentId: appt.id, equipmentType: 'Aire Split', items: [] }, T1.token)).body;
});

afterAll(closeDb);

describe('subida de fotos', () => {
  it('rechaza archivos que no son imágenes', async () => {
    const res = await api.upload('/works/photos', T1.token)
      .field('repairWorkId', String(work.id))
      .attach('photos', Buffer.from('<script>alert(1)</script>'), { filename: 'x.html', contentType: 'text/html' });
    expect(res.status).toBe(400);
    expect(filesOnDisk()).toHaveLength(0);
  });

  it('un técnico no sube fotos a una orden ajena y no queda nada en disco', async () => {
    const res = await api.upload('/works/photos', T2.token)
      .field('repairWorkId', String(work.id))
      .attach('photos', PNG, { filename: 'foto.png', contentType: 'image/png' });
    expect(res.status).toBe(403);
    expect(filesOnDisk()).toHaveLength(0);
  });

  it('el técnico asignado sube una foto y se sirve como imagen', async () => {
    const res = await api.upload('/works/photos', T1.token)
      .field('repairWorkId', String(work.id))
      .attach('photos', PNG, { filename: 'foto.png', contentType: 'image/png' });
    expect(res.status).toBe(201);
    const { url } = res.body.photos[0];
    expect(url).toMatch(/^\/uploads\/.+\.png$/);
    expect(filesOnDisk()).toEqual([path.basename(url)]);

    const img = await api.raw.get(url);
    expect(img.status).toBe(200);
    expect(img.headers['content-type']).toBe('image/png');
  });

  it('borrar el turno borra también los archivos de sus fotos', async () => {
    expect((await api.delete(`/appointments/${work.appointmentId}`, A)).status).toBe(200);
    expect(filesOnDisk()).toHaveLength(0);
  });
});
