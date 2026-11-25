// Valida req.body / req.params con un esquema zod y reemplaza los datos por la versión limpia.
// Los campos que no están en el esquema se descartan (evita "mass assignment": que el cliente
// envíe campos extra como role, userId, read, etc.).
export const validateBody = (schema) => (req, res, next) => {
  req.body = schema.parse(req.body ?? {});
  next();
};

export const validateParams = (schema) => (req, res, next) => {
  // En Express 5 req.params es de solo lectura como objeto, se guarda aparte
  req.validParams = schema.parse(req.params);
  next();
};
