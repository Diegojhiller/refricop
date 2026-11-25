import { Client, Appointment, RepairWork } from '../models/index.js';

export const getClients = async (req, res) => {
  const clients = await Client.findAll({
    include: [{ model: Appointment, include: [RepairWork] }],
    order: [['name', 'ASC']]
  });
  res.status(200).json(clients);
};

// req.body ya viene validado: no se puede inyectar userId ni otros campos
export const createClient = async (req, res) => {
  const newClient = await Client.create(req.body);
  res.status(201).json(newClient);
};
