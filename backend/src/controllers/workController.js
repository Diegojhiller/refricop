import { Appointment, RepairWork, RepairItem, RepairPhoto, Client, User, CustomerQuery, ServiceCatalog, FinanceTransaction, Review, Setting, sequelize } from '../models/index.js';
import { Op } from 'sequelize';
import { httpError } from '../utils/httpError.js';
import { removeUploadedFiles } from '../middlewares/upload.js';
import { emitNewAppointment } from '../socket.js';
import { uploadPhotosSchema } from '../validation/schemas.js';
import { findOrCreateClient } from '../services/clientService.js';
import { computeFinanceSummary } from '../services/financeService.js';

// ---------- Helpers de permisos ----------
const isAdmin = (user) => user?.role === 'Admin';
const isTechnician = (user) => user?.role === 'Technician';
const isClient = (user) => user?.role === 'Client';

// ¿El valor enviado cambia el valor actual? (para permitir que un formulario reenvíe datos sin cambios)
const changes = (current, incoming) => {
  if (incoming === undefined) return false;
  if (current instanceof Date || incoming instanceof Date) {
    const a = current ? new Date(current).getTime() : null;
    const b = incoming ? new Date(incoming).getTime() : null;
    return a !== b;
  }
  if (typeof current === 'string' && typeof incoming === 'number') return parseFloat(current) !== incoming;
  return (current ?? null) !== (incoming ?? null);
};

const assertTechnicianExists = async (technicianId) => {
  if (technicianId == null) return;
  const tech = await User.findOne({ where: { id: technicianId, role: 'Technician' } });
  if (!tech) throw httpError(400, 'El técnico seleccionado no existe');
};

const assertClientExists = async (clientId) => {
  if (clientId == null) return;
  const client = await Client.findByPk(clientId);
  if (!client) throw httpError(400, 'El cliente seleccionado no existe');
};

// Un técnico no puede tener dos visitas a menos de 1 hora de diferencia
const SLOT_MINUTES = 60;
const assertTechnicianAvailable = async ({ technicianId, date, excludeId = null }) => {
  if (technicianId == null || !date) return;
  const t = new Date(date).getTime();
  const margin = (SLOT_MINUTES - 1) * 60 * 1000;
  const where = {
    technicianId,
    status: { [Op.in]: ['Solicitado', 'Confirmado', 'En Curso'] },
    date: { [Op.between]: [new Date(t - margin), new Date(t + margin)] }
  };
  if (excludeId) where.id = { [Op.ne]: excludeId };
  const clash = await Appointment.findOne({ where });
  if (clash) {
    const when = new Date(clash.date).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: process.env.TZ || 'America/Argentina/Cordoba' });
    throw httpError(409, `El técnico ya tiene otra visita a las ${when} (turno #${clash.id}). Elegí otro horario.`);
  }
};

// Al finalizar una orden se registra la fecha de facturación y se completa el turno
const syncFinishedState = async (work, previousStatus, transaction) => {
  if (work.status === 'Finalizado' && previousStatus !== 'Finalizado') {
    work.finishedAt = new Date();
  } else if (work.status !== 'Finalizado') {
    work.finishedAt = null;
  }
  if (work.status === 'Finalizado') {
    await Appointment.update(
      { status: 'Completado' },
      { where: { id: work.appointmentId, status: { [Op.ne]: 'Completado' } }, transaction }
    );
  }
};

// ---------- Turnos ----------

// POST público: un visitante sin cuenta solicita un turno.
// Nunca puede asignar técnico ni confirmar: siempre queda "Solicitado".
export const bookAppointment = async (req, res) => {
  const { date, notes, clientName, clientPhone, clientAddress, latitude, longitude, equipmentBrand, equipmentModel, equipmentFrigocalories } = req.body;

  // Se vincula a la ficha del cliente (por teléfono) o se crea una nueva: así su historial queda completo
  const { client } = await findOrCreateClient({ name: clientName, phone: clientPhone, address: clientAddress });

  const newAppointment = await Appointment.create({
    date,
    notes,
    clientId: client.id,
    clientNameStr: clientName,
    clientPhoneStr: clientPhone,
    clientAddressStr: clientAddress,
    latitude,
    longitude,
    technicianId: null,
    status: 'Solicitado',
    equipmentBrand,
    equipmentModel,
    equipmentFrigocalories
  });

  await emitNewAppointment(req.app.get('io'), newAppointment);

  // Al público solo se le devuelve lo mínimo
  res.status(201).json({ id: newAppointment.id, date: newAppointment.date, status: newAppointment.status });
};

// POST autenticado: Cliente solicita turno propio; Admin/Técnico agendan para un cliente
export const createAppointment = async (req, res) => {
  const { date, notes, clientId, technicianId, clientName, clientPhone, clientAddress, equipmentBrand, equipmentModel, equipmentFrigocalories } = req.body;
  const user = req.user;

  const data = { date, notes, equipmentBrand, equipmentModel, equipmentFrigocalories };

  if (isClient(user)) {
    if (!user.clientId) throw httpError(400, 'El usuario no está vinculado a un cliente válido.');
    Object.assign(data, { clientId: user.clientId, technicianId: null, status: 'Solicitado' });
  } else {
    // Un técnico que agenda sin elegir técnico se lo asigna a sí mismo
    const finalTechnicianId = technicianId ?? (isTechnician(user) ? user.id : null);
    await assertTechnicianExists(finalTechnicianId);
    await assertClientExists(clientId);

    if (!clientId && !clientName) throw httpError(400, 'Indica un cliente registrado o el nombre del cliente');
    await assertTechnicianAvailable({ technicianId: finalTechnicianId, date });

    // Sin cliente elegido: se busca por teléfono o se crea su ficha
    let finalClientId = clientId ?? null;
    if (!finalClientId) {
      const { client } = await findOrCreateClient({ name: clientName, phone: clientPhone, address: clientAddress });
      finalClientId = client.id;
    }

    Object.assign(data, {
      clientId: finalClientId,
      clientNameStr: clientName ?? null,
      clientPhoneStr: clientPhone ?? null,
      clientAddressStr: clientAddress ?? null,
      technicianId: finalTechnicianId,
      status: finalTechnicianId ? 'Confirmado' : 'Solicitado'
    });
  }

  const newAppointment = await Appointment.create(data);
  await emitNewAppointment(req.app.get('io'), newAppointment);

  res.status(201).json(newAppointment);
};

// PUT: reglas por rol
//  - Admin: puede modificar todo.
//  - Técnico: solo turnos asignados a él; puede cambiar estado, notas y datos del equipo.
//    No puede reasignar técnico/cliente, ni cambiar datos de contacto o fecha.
//  - Cliente: solo sus turnos; puede cancelar si está Solicitado/Confirmado y editar
//    fecha/notas/equipo mientras esté Solicitado. Nada más.
export const updateAppointment = async (req, res) => {
  const user = req.user;
  const body = req.body;
  const appointment = await Appointment.findByPk(req.validParams.id);
  if (!appointment) throw httpError(404, 'Turno no encontrado');

  const fieldMap = {
    status: 'status',
    clientId: 'clientId',
    date: 'date',
    notes: 'notes',
    clientName: 'clientNameStr',
    clientPhone: 'clientPhoneStr',
    clientAddress: 'clientAddressStr',
    technicianId: 'technicianId',
    equipmentBrand: 'equipmentBrand',
    equipmentModel: 'equipmentModel',
    equipmentFrigocalories: 'equipmentFrigocalories'
  };

  // Campos que realmente cambian respecto al valor actual
  const changed = Object.keys(fieldMap).filter(k => changes(appointment[fieldMap[k]], body[k]));

  if (isClient(user)) {
    if (!user.clientId || appointment.clientId !== user.clientId) {
      throw httpError(403, 'No tienes permisos para modificar este turno');
    }
    const editable = appointment.status === 'Solicitado'
      ? ['status', 'date', 'notes', 'equipmentBrand', 'equipmentModel', 'equipmentFrigocalories']
      : ['status'];
    const forbidden = changed.filter(k => !editable.includes(k));
    if (forbidden.length) throw httpError(403, 'No puedes modificar estos datos del turno');

    if (changed.includes('status')) {
      if (body.status !== 'Cancelado') throw httpError(403, 'Solo puedes cancelar el turno');
      if (!['Solicitado', 'Confirmado'].includes(appointment.status)) {
        throw httpError(400, 'Este turno ya no se puede cancelar');
      }
    }
    if (changed.includes('date') && body.date.getTime() < Date.now()) {
      throw httpError(400, 'La fecha no puede estar en el pasado');
    }
  } else if (isTechnician(user)) {
    if (appointment.technicianId !== user.id) {
      throw httpError(403, 'Este turno no está asignado a ti');
    }
    const editable = ['status', 'notes', 'equipmentBrand', 'equipmentModel', 'equipmentFrigocalories'];
    const forbidden = changed.filter(k => !editable.includes(k));
    if (forbidden.length) throw httpError(403, 'Solo un administrador puede modificar cliente, técnico, contacto o fecha');
  } else if (!isAdmin(user)) {
    throw httpError(403, 'No tienes permisos');
  }

  if (changed.includes('technicianId')) await assertTechnicianExists(body.technicianId);
  if (changed.includes('clientId')) await assertClientExists(body.clientId);
  if (changed.includes('technicianId') || changed.includes('date')) {
    await assertTechnicianAvailable({
      technicianId: changed.includes('technicianId') ? body.technicianId : appointment.technicianId,
      date: changed.includes('date') ? body.date : appointment.date,
      excludeId: appointment.id
    });
  }

  for (const k of changed) appointment[fieldMap[k]] = body[k];

  await appointment.save();
  res.json(appointment);
};

// DELETE: solo Admin (la ruta ya lo restringe). Todo en una transacción.
export const deleteAppointment = async (req, res) => {
  const { id } = req.validParams;
  const appointment = await Appointment.findByPk(id);
  if (!appointment) throw httpError(404, 'Turno no encontrado');

  await sequelize.transaction(async (transaction) => {
    const repairWorks = await RepairWork.findAll({ where: { appointmentId: id }, transaction });
    for (const repairWork of repairWorks) {
      await RepairPhoto.destroy({ where: { repairWorkId: repairWork.id }, transaction });
      await RepairItem.destroy({ where: { repairWorkId: repairWork.id }, transaction });
      await repairWork.destroy({ transaction });
    }
    await Review.destroy({ where: { appointmentId: id }, transaction });
    await appointment.destroy({ transaction });
  });

  res.json({ message: 'Turno eliminado correctamente' });
};

export const getAppointments = async (req, res) => {
  const user = req.user;
  const queryOptions = {
    include: [
      { model: Client, attributes: ['name', 'phone', 'address'] },
      { model: User, attributes: ['id', 'name'] }
    ],
    order: [['date', 'ASC']]
  };

  if (isTechnician(user)) {
    queryOptions.where = { technicianId: user.id };
  } else if (isClient(user)) {
    if (!user.clientId) return res.status(200).json([]);
    queryOptions.where = { clientId: user.clientId };
    // El cliente necesita saber si ya calificó cada turno
    queryOptions.include.push({ model: Review, attributes: ['id', 'rating'] });
  }

  const appointments = await Appointment.findAll(queryOptions);
  res.status(200).json(appointments);
};

// ---------- Consultas públicas ----------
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

// ---------- Órdenes de trabajo ----------

// Carga la orden con su turno y verifica que el técnico sea el asignado
const loadWorkForUser = async (id, user, options = {}) => {
  const work = await RepairWork.findByPk(id, { include: [{ model: Appointment }], ...options });
  if (!work) throw httpError(404, 'Orden de trabajo no encontrada');
  if (isTechnician(user) && work.Appointment?.technicianId !== user.id) {
    throw httpError(403, 'Esta orden no pertenece a tus turnos');
  }
  return work;
};

// Agrega los ítems a la orden descontando stock. Devuelve el total.
// previousPrices: precios ya aplicados por serviceCatalogId (al editar, el técnico no pierde
// un descuento que haya puesto el Admin).
const applyItems = async (work, items, user, transaction, previousPrices = {}) => {
  let totalCost = 0;
  for (const item of items) {
    // Bloqueo de fila: evita que dos órdenes simultáneas descuenten el mismo stock
    const catItem = await ServiceCatalog.findByPk(item.serviceCatalogId, { transaction, lock: transaction.LOCK.UPDATE });
    if (!catItem) throw httpError(400, `El ítem de catálogo #${item.serviceCatalogId} no existe`);

    let price = parseFloat(catItem.defaultPrice);
    if (isAdmin(user) && item.priceApplied !== undefined) price = item.priceApplied;
    else if (previousPrices[catItem.id] !== undefined) price = previousPrices[catItem.id];

    // Los servicios "General" (mano de obra) no manejan stock
    if (catItem.category !== 'General') {
      if (catItem.stock < item.quantity) {
        throw httpError(400, `Stock insuficiente de "${catItem.name}" (disponible: ${catItem.stock})`);
      }
      catItem.stock -= item.quantity;
      await catItem.save({ transaction });
    }

    await RepairItem.create({
      quantity: item.quantity,
      priceApplied: price,
      repairWorkId: work.id,
      serviceCatalogId: catItem.id
    }, { transaction });

    totalCost += price * item.quantity;
  }
  return Math.round(totalCost * 100) / 100;
};

// Los precios y el stock se calculan en el servidor a partir del catálogo.
// Solo un Admin puede aplicar un precio distinto (p. ej. un descuento).
export const createRepairWork = async (req, res) => {
  const user = req.user;
  const { appointmentId, equipmentType, equipmentBrand, equipmentModel, equipmentFrigocalories, diagnosis, status, items } = req.body;

  const repair = await sequelize.transaction(async (transaction) => {
    const appointment = await Appointment.findByPk(appointmentId, { transaction });
    if (!appointment) throw httpError(404, 'Turno no encontrado');
    if (isTechnician(user) && appointment.technicianId !== user.id) {
      throw httpError(403, 'Este turno no está asignado a ti');
    }
    if (appointment.status === 'Cancelado') throw httpError(400, 'No se puede crear una orden para un turno cancelado');

    const existing = await RepairWork.findOne({ where: { appointmentId }, transaction });
    if (existing) throw httpError(409, 'Este turno ya tiene una orden de trabajo');

    const work = await RepairWork.create({
      appointmentId, equipmentType, equipmentBrand, equipmentModel, equipmentFrigocalories, diagnosis, status
    }, { transaction });

    const totalCost = await applyItems(work, items, user, transaction);

    work.totalCost = Math.round(totalCost * 100) / 100;
    await syncFinishedState(work, null, transaction);
    await work.save({ transaction });
    return work;
  });

  res.status(201).json(repair);
};

export const getRepairWorks = async (req, res) => {
  const appointmentInclude = {
    model: Appointment,
    include: [{ model: Client, attributes: ['name', 'address', 'phone'] }]
  };
  // El técnico solo ve las órdenes de sus turnos
  if (isTechnician(req.user)) {
    appointmentInclude.where = { technicianId: req.user.id };
    appointmentInclude.required = true;
  }

  const works = await RepairWork.findAll({
    include: [
      { model: RepairItem, include: [{ model: ServiceCatalog }] },
      { model: RepairPhoto },
      appointmentInclude
    ],
    order: [['createdAt', 'DESC']]
  });
  res.status(200).json(works);
};

// PUT: el técnico puede actualizar estado, diagnóstico y equipo de SUS órdenes.
// El costo total solo lo modifica un Admin.
export const updateRepairWork = async (req, res) => {
  const user = req.user;
  const repair = await loadWorkForUser(req.validParams.id, user);
  const { status, totalCost, diagnosis, equipmentType, equipmentBrand, equipmentModel, equipmentFrigocalories } = req.body;

  if (!isAdmin(user) && changes(repair.totalCost, totalCost)) {
    throw httpError(403, 'Solo un administrador puede modificar el costo total');
  }

  const previousStatus = repair.status;
  if (status !== undefined) repair.status = status;
  if (isAdmin(user) && totalCost !== undefined) repair.totalCost = totalCost;
  if (diagnosis !== undefined) repair.diagnosis = diagnosis;
  if (equipmentType !== undefined) repair.equipmentType = equipmentType;
  if (equipmentBrand !== undefined) repair.equipmentBrand = equipmentBrand;
  if (equipmentModel !== undefined) repair.equipmentModel = equipmentModel;
  if (equipmentFrigocalories !== undefined) repair.equipmentFrigocalories = equipmentFrigocalories;

  await sequelize.transaction(async (transaction) => {
    await syncFinishedState(repair, previousStatus, transaction);
    await repair.save({ transaction });
  });
  res.json(repair);
};

// PUT /works/:id/items: reemplaza los repuestos/servicios de una orden.
// Devuelve al stock lo que se quitó, descuenta lo nuevo y recalcula el total.
export const replaceRepairItems = async (req, res) => {
  const user = req.user;
  const { items } = req.body;
  await loadWorkForUser(req.validParams.id, user);

  const work = await sequelize.transaction(async (transaction) => {
    const w = await RepairWork.findByPk(req.validParams.id, { transaction, lock: transaction.LOCK.UPDATE });
    const oldItems = await RepairItem.findAll({ where: { repairWorkId: w.id }, include: [ServiceCatalog], transaction });

    const previousPrices = {};
    for (const it of oldItems) {
      previousPrices[it.serviceCatalogId] = parseFloat(it.priceApplied);
      if (it.ServiceCatalog && it.ServiceCatalog.category !== 'General') {
        await ServiceCatalog.increment('stock', { by: it.quantity, where: { id: it.serviceCatalogId }, transaction });
      }
    }
    await RepairItem.destroy({ where: { repairWorkId: w.id }, transaction });

    w.totalCost = await applyItems(w, items, user, transaction, previousPrices);
    await w.save({ transaction });
    return w;
  });

  const full = await RepairWork.findByPk(work.id, { include: [{ model: RepairItem, include: [ServiceCatalog] }] });
  res.json(full);
};

export const uploadPhotos = async (req, res) => {
  const files = req.files || [];
  try {
    if (files.length === 0) throw httpError(400, 'No se subieron archivos');
    const { repairWorkId } = uploadPhotosSchema.parse(req.body ?? {});
    await loadWorkForUser(repairWorkId, req.user);

    const savedPhotos = await RepairPhoto.bulkCreate(
      files.map(file => ({ url: `/uploads/${file.filename}`, repairWorkId }))
    );
    res.status(201).json({ message: 'Fotos subidas', photos: savedPhotos });
  } catch (err) {
    // Si la petición se rechaza, no dejar archivos huérfanos en disco
    await removeUploadedFiles(files);
    throw err;
  }
};

// ---------- Finanzas ----------
export const getFinances = async (req, res) => {
  const summary = await computeFinanceSummary();
  const goal = await Setting.findByPk('monthlyGoal');
  res.status(200).json({ ...summary, monthlyGoal: goal ? Number(goal.value) : null });
};

export const getFinanceTransactions = async (req, res) => {
  const transactions = await FinanceTransaction.findAll({ order: [['date', 'DESC']] });
  res.status(200).json(transactions);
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

// ---------- Estadísticas del Dashboard ----------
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
