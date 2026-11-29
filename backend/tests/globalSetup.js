import pg from 'pg';

// Crea la base de pruebas si no existe (una sola vez, antes de todos los tests)
export default async function setup() {
  const name = process.env.TEST_DB_NAME || 'refricop_test';
  if (!/^[a-z0-9_]+_test$/.test(name)) throw new Error(`La base de pruebas debe terminar en "_test" (se borra entera). Recibido: ${name}`);

  const client = new pg.Client({
    host: process.env.TEST_DB_HOST || '127.0.0.1',
    port: Number(process.env.TEST_DB_PORT || 5432),
    user: process.env.TEST_DB_USER || 'postgres',
    password: process.env.TEST_DB_PASS ?? 'postgres',
    database: 'postgres'
  });
  await client.connect().catch((err) => {
    throw new Error(`No se pudo conectar a PostgreSQL para los tests (${err.code || err.message}). ¿Está levantado?`);
  });
  const { rowCount } = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [name]);
  if (!rowCount) await client.query(`CREATE DATABASE "${name}"`);
  await client.end();
}
