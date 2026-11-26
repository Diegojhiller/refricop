import multer from 'multer';
import { httpError } from '../utils/httpError.js';

const ALLOWED_TYPES = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/heic': '.heic',
  'image/heif': '.heif'
};

// Las fotos quedan en memoria (máximo 5 de 5 MB) hasta validar la petición;
// después services/photoStorage.js las guarda en disco o en la nube.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 5 },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED_TYPES[file.mimetype]) return cb(httpError(400, 'Solo se permiten imágenes JPG, PNG, WEBP o HEIC'));
    // La extensión sale del tipo validado, nunca del nombre que manda el cliente
    file.extension = ALLOWED_TYPES[file.mimetype];
    return cb(null, true);
  }
});

export default upload;
