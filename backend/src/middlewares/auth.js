import jwt from 'jsonwebtoken';

// Extrae y verifica un JWT. Devuelve el payload o null si es inválido/expirado.
export const decodeToken = (token) => {
  if (!token || typeof token !== 'string') return null;
  try {
    return jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return null;
  }
};

export const verifyToken = (req, res, next) => {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ message: 'Se requiere iniciar sesión' });
  }

  const decoded = decodeToken(token);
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
