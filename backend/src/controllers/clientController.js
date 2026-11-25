import { Client, Appointment, RepairWork } from '../models/index.js';
import { httpError } from '../utils/httpError.js';

export const getClients = async (req, res) => {
  const clients = await Client.findAll({
    include: [{ model: Appointment, include: [RepairWork] }],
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
