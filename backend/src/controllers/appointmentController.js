import { Appointment, RepairWork, RepairItem, RepairPhoto, Client, User, Review, sequelize } from '../models/index.js';
import { Op } from 'sequelize';
import { httpError } from '../utils/httpError.js';
import { isAdmin, isTechnician, isClient, changes } from '../utils/roles.js';
import { emitNewAppointment } from '../socket.js';
import { findOrCreateClient } from '../services/clientService.js';
import { deletePhotos } from '../services/photoStorage.js';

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

  const photoUrls = [];
  await sequelize.transaction(async (transaction) => {
    const repairWorks = await RepairWork.findAll({ where: { appointmentId: id }, include: [RepairPhoto], transaction });
    for (const repairWork of repairWorks) {
      photoUrls.push(...repairWork.RepairPhotos.map(p => p.url));
      await RepairPhoto.destroy({ where: { repairWorkId: repairWork.id }, transaction });
      await RepairItem.destroy({ where: { repairWorkId: repairWork.id }, transaction });
      await repairWork.destroy({ transaction });
    }
    await Review.destroy({ where: { appointmentId: id }, transaction });
    await appointment.destroy({ transaction });
  });
  // Los archivos se borran después de confirmar la transacción
  await deletePhotos(photoUrls);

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
