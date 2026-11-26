import dotenv from 'dotenv';
dotenv.config({ quiet: true });

import { sequelize } from './models/index.js';
import { connectDB } from './config/db.js';
import { runMigrations } from './migrations.js';
import { createApp } from './app.js';

// ---------- Configuración obligatoria ----------
if (!process.env.JWT_SECRET) {
  console.error('FATAL: falta la variable de entorno JWT_SECRET. Ver backend/.env.example');
  process.exit(1);
}
if (process.env.JWT_SECRET.length < 32) {
  console.warn('ADVERTENCIA: JWT_SECRET es corto. Usa al menos 32 caracteres aleatorios.');
}

const { server } = createApp();

const PORT = process.env.PORT || 5000;

const start = async () => {
  await connectDB();

  // sync() solo crea tablas que no existen; NO modifica las existentes.
  // "alter" puede borrar/alterar columnas con datos reales: solo se usa si se pide explícitamente.
  const alter = process.env.DB_SYNC_ALTER === 'true';
  try {
    await sequelize.sync(alter ? { alter: true } : {});
    await runMigrations();
    console.log(`Modelos de BD sincronizados${alter ? ' (modo alter)' : ''}.`);
  } catch (error) {
    console.error('Error sincronizando la base de datos:', error.message);
    process.exit(1);
  }

  server.listen(PORT, () => {
    console.log(`Servidor escuchando en el puerto ${PORT}.`);
  });
};

start();
