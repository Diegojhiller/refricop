import { Sequelize } from 'sequelize';
import dotenv from 'dotenv';
dotenv.config({ quiet: true });

// Base de datos: PostgreSQL (en producción, Supabase).
// Opción A: DATABASE_URL completa (la de Supabase → Connect → Session pooler).
// Opción B: variables sueltas DB_NAME, DB_USER, DB_PASS, DB_HOST, DB_PORT (desarrollo y tests).
const url = process.env.DATABASE_URL;
const host = url ? new URL(url).hostname : (process.env.DB_HOST || '127.0.0.1');
const isLocal = ['localhost', '127.0.0.1', '::1'].includes(host);

// SSL: obligatorio fuera de la máquina local (Supabase lo exige). DB_SSL=true/false lo fuerza.
const useSsl = process.env.DB_SSL ? process.env.DB_SSL === 'true' : !isLocal;

const options = {
  dialect: 'postgres',
  logging: false,
  dialectOptions: useSsl ? { ssl: { require: true, rejectUnauthorized: false } } : {},
  pool: { max: Number(process.env.DB_POOL_MAX) || 5, idle: 10_000, acquire: 30_000 }
};

const sequelize = url
  ? new Sequelize(url, options)
  : new Sequelize(process.env.DB_NAME, process.env.DB_USER, process.env.DB_PASS, {
    ...options,
    host,
    port: Number(process.env.DB_PORT) || 5432
  });

const connectDB = async () => {
  try {
    await sequelize.authenticate();
    console.log('Base de datos conectada correctamente.');
  } catch (error) {
    const code = error.original?.code;
    if (code === '3D000') {
      console.error(`La base de datos '${process.env.DB_NAME}' no existe. Créala con: CREATE DATABASE ${process.env.DB_NAME};`);
    } else {
      console.error('No se pudo conectar a la base de datos:', error.message);
    }
    process.exit(1);
  }
};

export { sequelize, connectDB };
