import { ServiceCatalog, RepairItem, StockRequest } from '../models/index.js';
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

// Un ítem ya usado en órdenes no se borra: rompería el detalle y los PDF de esas órdenes
export const deleteCatalogItem = async (req, res) => {
  const item = await ServiceCatalog.findByPk(req.validParams.id);
  if (!item) throw httpError(404, 'Ítem no encontrado');
  const used = await RepairItem.count({ where: { serviceCatalogId: item.id } });
  if (used > 0) {
    throw httpError(409, `"${item.name}" se usó en ${used} orden(es) y no se puede borrar. Podés cambiarle el nombre o el precio.`);
  }
  await StockRequest.destroy({ where: { serviceCatalogId: item.id } });
  await item.destroy();
  res.json({ message: 'Ítem eliminado' });
};
