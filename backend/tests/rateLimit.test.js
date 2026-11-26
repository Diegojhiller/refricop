import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { resetDb, createClient, closeDb } from './helpers.js';

// Archivo aparte: el límite es por IP y en memoria, y no debe afectar a los demás tests
const api = createClient();

beforeAll(resetDb);
afterAll(closeDb);

describe('rate limiting', () => {
  it('bloquea la fuerza bruta en el login con 429', async () => {
    let last;
    for (let i = 0; i < 12; i++) last = await api.post('/auth/login', { email: 'nadie@x.com', password: `MalaClave${i}` });
    expect(last.status).toBe(429);
  });
});
