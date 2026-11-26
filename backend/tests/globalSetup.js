import mysql from 'mysql2/promise';

// Crea la base de pruebas si no existe (una sola vez, antes de todos los tests)
export default async function setup() {
  const name = process.env.TEST_DB_NAME || 'refricop_test';
  if (!/_test$/.test(name)) throw new Error(`La base de pruebas debe terminar en "_test" (se borra entera). Recibido: ${name}`);

  const conn = await mysql.createConnection({
    host: process.env.TEST_DB_HOST || '127.0.0.1',
    port: Number(process.env.TEST_DB_PORT || 3306),
    user: process.env.TEST_DB_USER || 'root',
    password: process.env.TEST_DB_PASS || ''
  }).catch((err) => {
    throw new Error(`No se pudo conectar a MySQL para los tests (${err.code || err.message}). ¿Está levantado?`);
  });
  await conn.query(`CREATE DATABASE IF NOT EXISTS \`${name}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
  await conn.end();
}
