import { ServiceCatalog } from '../models/index.js';
import { httpError } from '../utils/httpError.js';

export const getCatalog = async (req, res) => {
  const items = await ServiceCatalog.findAll({ order: [['category', 'ASC'], ['name', 'ASC']] });
  res.status(200).json(items);
};

export const createCatalogItem = async (req, res) => {
  const newItem = await ServiceCatalog.create(req.body);
  res.status(201).json(newItem);
};

export const updateCatalogItem = async (req, res) => {
  const item = await ServiceCatalog.findByPk(req.validParams.id);
  if (!item) throw httpError(404, 'Ítem no encontrado');
  await item.update(req.body);
  res.status(200).json(item);
};
