import jwt from 'jsonwebtoken';
import { User } from '../models/index.js';

// Verifica la firma y el vencimiento de un JWT. Devuelve el payload o null.
const verifyJwt = (token) => {
  if (!token || typeof token !== 'string') return null;
  try {
    return jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return null;
  }
};

// Valida el token contra la base: el usuario tiene que existir y el token tiene que ser
// posterior al último cambio de contraseña. El rol se toma de la base (si un Admin le
// quita permisos a alguien, rige en la siguiente petición, sin esperar a que venza el token).
export const decodeToken = async (token) => {
  const payload = verifyJwt(token);
  if (!payload) return null;
  const user = await User.findByPk(payload.id, { attributes: ['id', 'role', 'passwordChangedAt'] });
  if (!user) return null;
  if (user.passwordChangedAt && payload.iat < Math.floor(user.passwordChangedAt.getTime() / 1000)) return null;
  return { ...payload, role: user.role };
};

export const verifyToken = async (req, res, next) => {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ message: 'Se requiere iniciar sesión' });
  }

  const decoded = await decodeToken(token);
  if (!decoded) {
    return res.status(401).json({ message: 'Sesión inválida o expirada' });
  }

  req.user = decoded;
  return next();
};

// 401 = no autenticado; 403 = autenticado pero sin permisos
export const verifyRole = (roles) => (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ message: 'Se requiere iniciar sesión' });
  }
  if (!roles.includes(req.user.role)) {
    return res.status(403).json({ message: 'No tienes los permisos requeridos' });
  }
  return next();
};
