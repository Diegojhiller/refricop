import { User, StockRequest, ServiceCatalog, Setting, Review, Client, sequelize } from '../models/index.js';
import { httpError } from '../utils/httpError.js';

// ---------- Personal (Admin) ----------
export const getStaff = async (req, res) => {
  const staff = await User.findAll({
    where: { role: ['Admin', 'Technician'] },
    attributes: ['id', 'name', 'email', 'role', 'createdAt'],
    order: [['role', 'ASC'], ['name', 'ASC']]
  });
  res.json(staff);
};

// ---------- Pedidos de reposición de stock ----------
const requestInclude = [
  { model: ServiceCatalog, attributes: ['id', 'name', 'stock', 'category'] },
  { model: User, as: 'requester', attributes: ['id', 'name'] }
];

// El Admin ve todos; el técnico solo los suyos
export const getStockRequests = async (req, res) => {
  const where = req.user.role === 'Admin' ? {} : { requesterId: req.user.id };
  const requests = await StockRequest.findAll({ where, include: requestInclude, order: [['createdAt', 'DESC']], limit: 100 });
  res.json(requests);
};

export const createStockRequest = async (req, res) => {
  const { serviceCatalogId, quantity, notes } = req.body;
  const item = await ServiceCatalog.findByPk(serviceCatalogId);
  if (!item) throw httpError(404, 'Ítem no encontrado');
  if (item.category === 'General') throw httpError(400, 'Los servicios de mano de obra no manejan stock');

  const request = await StockRequest.create({ serviceCatalogId, quantity, notes, requesterId: req.user.id });
  res.status(201).json(await StockRequest.findByPk(request.id, { include: requestInclude }));
};

// Aprobar suma el stock en la misma transacción (no queda aprobado sin stock ni al revés)
export const resolveStockRequest = (approve) => async (req, res) => {
  const result = await sequelize.transaction(async (transaction) => {
    const request = await StockRequest.findByPk(req.validParams.id, { transaction, lock: transaction.LOCK.UPDATE });
    if (!request) throw httpError(404, 'Pedido no encontrado');
    if (request.status !== 'Pendiente') throw httpError(409, `El pedido ya fue ${request.status.toLowerCase()}`);

    if (approve) {
      await ServiceCatalog.increment('stock', { by: request.quantity, where: { id: request.serviceCatalogId }, transaction });
    }
    request.status = approve ? 'Aprobado' : 'Rechazado';
    request.resolvedAt = new Date();
    await request.save({ transaction });
    return request;
  });
  res.json(await StockRequest.findByPk(result.id, { include: requestInclude }));
};

// ---------- Configuración ----------
export const getMonthlyGoal = async (req, res) => {
  const goal = await Setting.findByPk('monthlyGoal');
  res.json({ value: goal ? Number(goal.value) : null });
};

export const setMonthlyGoal = async (req, res) => {
  await Setting.upsert({ key: 'monthlyGoal', value: String(req.body.value) });
  res.json({ value: req.body.value });
};

// ---------- Moderación de reseñas ----------
export const getAllReviews = async (req, res) => {
  const reviews = await Review.findAll({
    include: [{ model: Client, attributes: ['name'] }],
    order: [['createdAt', 'DESC']],
    limit: 200
  });
  res.json(reviews);
};

export const updateReview = async (req, res) => {
  const review = await Review.findByPk(req.validParams.id);
  if (!review) throw httpError(404, 'Reseña no encontrada');
  review.showOnLanding = req.body.showOnLanding;
  await review.save();
  res.json(review);
};
