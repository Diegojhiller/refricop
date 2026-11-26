import { Appointment, RepairWork, RepairItem, RepairPhoto, ServiceCatalog, Client, sequelize } from '../models/index.js';
import { Op } from 'sequelize';
import { httpError } from '../utils/httpError.js';
import { isAdmin, isTechnician, changes } from '../utils/roles.js';
import { savePhotos, deletePhotos } from '../services/photoStorage.js';
import { uploadPhotosSchema } from '../validation/schemas.js';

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

    work.totalCost = totalCost;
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

// Las fotos se guardan recién después de validar la orden y los permisos
export const uploadPhotos = async (req, res) => {
  const files = req.files || [];
  if (files.length === 0) throw httpError(400, 'No se subieron archivos');
  const { repairWorkId } = uploadPhotosSchema.parse(req.body ?? {});
  await loadWorkForUser(repairWorkId, req.user);

  const urls = await savePhotos(files);
  try {
    const photos = await RepairPhoto.bulkCreate(urls.map(url => ({ url, repairWorkId })));
    res.status(201).json({ message: 'Fotos subidas', photos });
  } catch (err) {
    await deletePhotos(urls);
    throw err;
  }
};
