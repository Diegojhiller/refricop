import multer from 'multer';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { httpError } from '../utils/httpError.js';

export const UPLOAD_DIR = path.resolve('uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const ALLOWED_TYPES = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/heic': '.heic',
  'image/heif': '.heif'
};

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  // Nombre aleatorio: no se usa el nombre ni la extensión que manda el cliente
  filename: (req, file, cb) => cb(null, `${Date.now()}-${crypto.randomUUID()}${ALLOWED_TYPES[file.mimetype]}`)
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024, files: 5 },
  fileFilter: (req, file, cb) => {
    if (ALLOWED_TYPES[file.mimetype]) return cb(null, true);
    return cb(httpError(400, 'Solo se permiten imágenes JPG, PNG, WEBP o HEIC'));
  }
});

// Borra archivos ya subidos cuando la petición se rechaza después de multer
export const removeUploadedFiles = async (files = []) => {
  await Promise.all(files.map(f => fs.promises.unlink(f.path).catch(() => {})));
};

export default upload;
