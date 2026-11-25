import { Client } from '../models/index.js';

// Solo dígitos, sin prefijos de país/operador, para comparar teléfonos escritos distinto
// ("+54 9 351 555-1234", "351 5551234" y "3515551234" son el mismo).
export const normalizePhone = (phone = '') => {
  const digits = String(phone).replace(/\D/g, '');
  return digits.length > 10 ? digits.slice(-10) : digits;
};

// Busca un cliente por teléfono; si no existe lo crea. Así todos los turnos quedan
// vinculados a una ficha de cliente y su historial se completa solo.
export const findOrCreateClient = async ({ name, phone, address }, options = {}) => {
  const target = normalizePhone(phone);
  if (target.length >= 6) {
    const candidates = await Client.findAll({ attributes: ['id', 'phone'], transaction: options.transaction });
    const match = candidates.find(c => normalizePhone(c.phone) === target);
    if (match) return { client: await Client.findByPk(match.id, options), created: false };
  }
  const client = await Client.create({
    name,
    phone: phone || 'Sin teléfono',
    address: address || 'Sin dirección'
  }, options);
  return { client, created: true };
};
