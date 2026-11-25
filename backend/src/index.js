import dotenv from 'dotenv';
dotenv.config();

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { createServer } from 'http';

import { sequelize } from './models/index.js';
import { connectDB } from './config/db.js';
import apiRoutes from './routes/api.js';
import { initSocket } from './socket.js';
import { runMigrations } from './migrations.js';
import { UPLOAD_DIR } from './middlewares/upload.js';
import { errorHandler, notFoundHandler } from './middlewares/errorHandler.js';

const isProduction = process.env.NODE_ENV === 'production';

// ---------- Configuración obligatoria ----------
if (!process.env.JWT_SECRET) {
  console.error('FATAL: falta la variable de entorno JWT_SECRET. Ver backend/.env.example');
  process.exit(1);
}
if (process.env.JWT_SECRET.length < 32) {
  console.warn('ADVERTENCIA: JWT_SECRET es corto. Usa al menos 32 caracteres aleatorios.');
}

// ---------- CORS: solo los orígenes (dominios del frontend) permitidos ----------
// CORS_ORIGINS=https://refricop.vercel.app,https://otro-dominio.com
const allowedOrigins = (process.env.CORS_ORIGINS || '')
  .split(',')
  .map(o => o.trim())
  .filter(Boolean);

if (allowedOrigins.length === 0) {
  if (isProduction) {
    console.error('ADVERTENCIA: CORS_ORIGINS no está configurado. En producción se bloquean todas las peticiones de otros dominios.');
  } else {
    console.warn('CORS_ORIGINS no configurado: en desarrollo se permite cualquier origen.');
  }
}

const corsOptions = {
  origin: (origin, callback) => {
    // Peticiones sin origin (apps nativas Capacitor, curl, mismo dominio) se permiten
    if (!origin) return callback(null, true);
    if (allowedOrigins.includes(origin)) return callback(null, true);
    if (allowedOrigins.length === 0 && !isProduction) return callback(null, true);
    return callback(null, false);
  },
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization']
};

const app = express();
const server = createServer(app);

// Detrás de un proxy (Clever Cloud, Render, etc.) para que el rate limit vea la IP real
app.set('trust proxy', Number(process.env.TRUST_PROXY ?? (isProduction ? 1 : 0)));
app.disable('x-powered-by');

const io = initSocket(server, corsOptions);
app.set('io', io);

app.use(helmet({
  // Las fotos de /uploads se muestran desde el dominio del frontend
  crossOriginResourcePolicy: { policy: 'cross-origin' }
}));
app.use(cors(corsOptions));
app.use(express.json({ limit: '100kb' }));

app.use('/uploads', express.static(UPLOAD_DIR, {
  dotfiles: 'deny',
  index: false,
  setHeaders: (res) => res.setHeader('X-Content-Type-Options', 'nosniff')
}));

app.get('/api/health', (req, res) => {
  res.json({ message: 'Refricop API Server Running' });
});

app.use('/api', apiRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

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
