import { ZodError } from 'zod';
import { UniqueConstraintError, ValidationError as SequelizeValidationError } from 'sequelize';
import multer from 'multer';
import { HttpError } from '../utils/httpError.js';

// Manejador de errores central. Nunca devuelve detalles internos (stack, SQL, objetos de error) al cliente.
// eslint-disable-next-line no-unused-vars
export const errorHandler = (err, req, res, next) => {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ message: err.message });
  }

  if (err instanceof ZodError) {
    return res.status(400).json({
      message: 'Datos inválidos',
      errors: err.issues.map(i => ({ field: i.path.join('.'), message: i.message }))
    });
  }

  if (err instanceof UniqueConstraintError) {
    return res.status(409).json({ message: 'El registro ya existe' });
  }

  if (err instanceof SequelizeValidationError) {
    return res.status(400).json({ message: 'Datos inválidos' });
  }

  if (err instanceof multer.MulterError) {
    const message = err.code === 'LIMIT_FILE_SIZE'
      ? 'Cada foto puede pesar como máximo 5 MB'
      : err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE'
        ? 'Se permiten como máximo 5 fotos'
        : 'Error al subir archivos';
    return res.status(400).json({ message });
  }

  // JSON mal formado en el body
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'JSON inválido' });
  }
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ message: 'La petición es demasiado grande' });
  }

  console.error(`[${req.method} ${req.originalUrl}]`, err);
  return res.status(500).json({ message: 'Error interno del servidor' });
};

export const notFoundHandler = (req, res) => {
  res.status(404).json({ message: 'Recurso no encontrado' });
};
