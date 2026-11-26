import { CustomerQuery } from '../models/index.js';
import { httpError } from '../utils/httpError.js';

// Consultas que llegan desde el formulario público de la landing
export const createQuery = async (req, res) => {
  const newQuery = await CustomerQuery.create(req.body);
  res.status(201).json({ id: newQuery.id, message: 'Consulta enviada' });
};

export const markQueryRead = async (req, res) => {
  const query = await CustomerQuery.findByPk(req.validParams.id);
  if (!query) throw httpError(404, 'Consulta no encontrada');
  query.read = req.body.read ?? true;
  await query.save();
  res.json(query);
};

export const getQueries = async (req, res) => {
  const queries = await CustomerQuery.findAll({ order: [['createdAt', 'DESC']] });
  res.status(200).json(queries);
};
