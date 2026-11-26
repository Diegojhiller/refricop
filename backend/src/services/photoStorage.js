import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { v2 as cloudinary } from 'cloudinary';

// Almacenamiento de fotos de las órdenes.
//  - Con CLOUDINARY_URL (cloudinary://clave:secreto@nube) las fotos van a Cloudinary y
//    sobreviven a los deploys (en Clever Cloud o Render el disco se borra en cada deploy).
//  - Sin esa variable se guardan en backend/uploads (sirve para desarrollo).

export const UPLOAD_DIR = path.resolve(process.env.UPLOAD_DIR || 'uploads');
const CLOUD_FOLDER = process.env.CLOUDINARY_FOLDER || 'refricop';

export const usesCloud = () => Boolean(process.env.CLOUDINARY_URL);

if (!usesCloud()) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const randomName = (ext) => `${Date.now()}-${crypto.randomUUID()}${ext}`;

const saveLocal = async (file) => {
  const name = randomName(file.extension);
  await fs.promises.writeFile(path.join(UPLOAD_DIR, name), file.buffer);
  return `/uploads/${name}`;
};

const saveCloud = (file) => new Promise((resolve, reject) => {
  cloudinary.uploader.upload_stream(
    { folder: CLOUD_FOLDER, resource_type: 'image' },
    (err, result) => (err ? reject(err) : resolve(result.secure_url))
  ).end(file.buffer);
});

// "https://res.cloudinary.com/<nube>/image/upload/v123/refricop/abc.jpg" -> "refricop/abc"
const cloudPublicId = (url) => {
  const match = url.match(/\/upload\/(?:v\d+\/)?(.+)\.[a-z0-9]+$/i);
  return match ? match[1] : null;
};

// Guarda las fotos (buffers de multer) y devuelve sus URLs en el mismo orden.
// Si una falla, borra las que ya se habían guardado.
export const savePhotos = async (files) => {
  const saved = [];
  try {
    for (const file of files) saved.push(await (usesCloud() ? saveCloud(file) : saveLocal(file)));
    return saved;
  } catch (err) {
    await deletePhotos(saved);
    throw err;
  }
};

// Borra fotos por URL. Nunca lanza error: una foto que no se puede borrar no debe frenar la operación.
export const deletePhotos = async (urls = []) => {
  await Promise.all(urls.map(async (url) => {
    try {
      if (/^https?:\/\//.test(url)) {
        const id = cloudPublicId(url);
        if (id && usesCloud()) await cloudinary.uploader.destroy(id);
      } else if (url.startsWith('/uploads/')) {
        await fs.promises.unlink(path.join(UPLOAD_DIR, path.basename(url)));
      }
    } catch (err) {
      console.warn(`No se pudo borrar la foto ${url}: ${err.message}`);
    }
  }));
};
