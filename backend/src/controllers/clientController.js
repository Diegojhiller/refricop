import { Client, Appointment, RepairWork, User } from '../models/index.js';
import { httpError } from '../utils/httpError.js';
import { isTechnician } from '../utils/roles.js';

// Admin: todos los clientes. Técnico: solo los que tuvieron turnos con él, y solo esos turnos.
export const getClients = async (req, res) => {
  const tech = isTechnician(req.user);
  const clients = await Client.findAll({
    include: [
      {
        model: Appointment,
        include: [RepairWork],
        ...(tech ? { where: { technicianId: req.user.id }, required: true } : {})
      },
      // Para saber si el cliente tiene cuenta (el Admin puede resetearle la contraseña)
      ...(tech ? [] : [{ model: User, attributes: ['id', 'email'] }])
    ],
    order: [['name', 'ASC'], [Appointment, 'date', 'DESC']]
  });
  res.status(200).json(clients);
};

// req.body ya viene validado: no se puede inyectar userId ni otros campos
export const createClient = async (req, res) => {
  const newClient = await Client.create(req.body);
  res.status(201).json(newClient);
};

export const updateClient = async (req, res) => {
  const client = await Client.findByPk(req.validParams.id);
  if (!client) throw httpError(404, 'Cliente no encontrado');
  if (isTechnician(req.user)) {
    const own = await Appointment.count({ where: { clientId: client.id, technicianId: req.user.id } });
    if (!own) throw httpError(403, 'Este cliente no tiene turnos asignados a vos');
  }
  await client.update(req.body);
  res.json(client);
};

// Solo se puede borrar un cliente sin turnos ni cuenta de usuario (para no perder historial)
export const deleteClient = async (req, res) => {
  const client = await Client.findByPk(req.validParams.id);
  if (!client) throw httpError(404, 'Cliente no encontrado');
  if (client.userId) throw httpError(409, 'El cliente tiene una cuenta de usuario; no se puede borrar.');
  const appointments = await Appointment.count({ where: { clientId: client.id } });
  if (appointments > 0) {
    throw httpError(409, `El cliente tiene ${appointments} turno(s) registrados. Borrá primero sus turnos para no perder historial por error.`);
  }
  await client.destroy();
  res.json({ message: 'Cliente eliminado' });
};
