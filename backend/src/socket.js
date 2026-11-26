import { Server } from 'socket.io';
import { decodeToken } from './middlewares/auth.js';
import { Client } from './models/index.js';

const ROOM_ADMINS = 'role:admin';
const techRoom = (id) => `tech:${id}`;

// Socket.io con autenticación: solo usuarios con JWT válido pueden conectarse,
// y cada uno recibe únicamente los eventos que le corresponden.
export const initSocket = (server, corsOptions) => {
  const io = new Server(server, { cors: corsOptions });

  io.use(async (socket, next) => {
    try {
      const user = await decodeToken(socket.handshake.auth?.token);
      if (!user) return next(new Error('No autorizado'));
      socket.data.user = user;
      return next();
    } catch (err) {
      return next(err);
    }
  });

  io.on('connection', (socket) => {
    const { user } = socket.data;
    if (user.role === 'Admin') socket.join(ROOM_ADMINS);
    if (user.role === 'Technician') socket.join(techRoom(user.id));
    // Los clientes se conectan pero no reciben avisos de turnos de otras personas
  });

  return io;
};

// Notifica un turno nuevo a los Admins y al técnico asignado (si lo hay)
export const emitNewAppointment = async (io, appointment) => {
  if (!io) return;
  try {
    let clientName = appointment.clientNameStr;
    let clientAddress = appointment.clientAddressStr;
    if (appointment.clientId && (!clientName || !clientAddress)) {
      const client = await Client.findByPk(appointment.clientId, { attributes: ['name', 'address'] });
      clientName = clientName || client?.name;
      clientAddress = clientAddress || client?.address;
    }

    const payload = {
      id: appointment.id,
      date: appointment.date,
      status: appointment.status,
      notes: appointment.notes,
      clientNameStr: clientName || null,
      clientAddressStr: clientAddress || null,
      latitude: appointment.latitude ?? null,
      longitude: appointment.longitude ?? null
    };

    let target = io.to(ROOM_ADMINS);
    if (appointment.technicianId) target = target.to(techRoom(appointment.technicianId));
    target.emit('nueva_reserva', payload);
  } catch (err) {
    // Una falla de notificación nunca debe romper la creación del turno
    console.error('Error emitiendo notificación de turno:', err);
  }
};
