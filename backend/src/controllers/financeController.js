import { Appointment, RepairWork, Client, User, FinanceTransaction, Setting } from '../models/index.js';
import { Op } from 'sequelize';
import { httpError } from '../utils/httpError.js';
import { computeFinanceSummary } from '../services/financeService.js';

export const getFinances = async (req, res) => {
  const summary = await computeFinanceSummary();
  const goal = await Setting.findByPk('monthlyGoal');
  res.status(200).json({ ...summary, monthlyGoal: goal ? Number(goal.value) : null });
};

export const createFinanceTransaction = async (req, res) => {
  const { description, amount, type, date } = req.body;
  const transaction = await FinanceTransaction.create({
    description,
    amount,
    type,
    date: date ?? new Date()
  });
  res.status(201).json(transaction);
};

export const updateFinanceTransaction = async (req, res) => {
  const transaction = await FinanceTransaction.findByPk(req.validParams.id);
  if (!transaction) throw httpError(404, 'Movimiento no encontrado');
  await transaction.update(req.body);
  res.status(200).json(transaction);
};

export const deleteFinanceTransaction = async (req, res) => {
  const transaction = await FinanceTransaction.findByPk(req.validParams.id);
  if (!transaction) throw httpError(404, 'Movimiento no encontrado');
  await transaction.destroy();
  res.status(200).json({ message: 'Movimiento eliminado correctamente' });
};

// Estadísticas del panel del Admin
export const getDashboardStats = async (req, res) => {
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const todayEnd = new Date();
  todayEnd.setHours(23, 59, 59, 999);

  const activeWorksCount = await RepairWork.count({
    where: { status: { [Op.in]: ['En Progreso', 'Esperando Repuestos'] } }
  });

  const appointmentsTodayCount = await Appointment.count({
    where: { date: { [Op.between]: [todayStart, todayEnd] } }
  });

  const registeredClientsCount = await Client.count();

  // Mismo cálculo que la pantalla de Finanzas
  const summary = await computeFinanceSummary();
  const estimatedRevenue = summary.month.income;

  const upcomingAppointments = await Appointment.findAll({
    where: {
      status: { [Op.in]: ['Solicitado', 'Confirmado', 'En Curso'] },
      date: { [Op.gte]: todayStart }
    },
    include: [
      { model: Client, attributes: ['name', 'phone'] },
      { model: User, attributes: ['id', 'name'] }
    ],
    order: [['date', 'ASC']],
    limit: 5
  });

  res.status(200).json({
    activeWorksCount,
    appointmentsTodayCount,
    registeredClientsCount,
    estimatedRevenue,
    upcomingAppointments
  });
};

// Meta de facturación mensual (se muestra en Finanzas)
export const setMonthlyGoal = async (req, res) => {
  await Setting.upsert({ key: 'monthlyGoal', value: String(req.body.value) });
  res.json({ value: req.body.value });
};
