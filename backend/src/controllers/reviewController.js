import { Review, Client, Appointment } from '../models/index.js';
import { httpError } from '../utils/httpError.js';

// Una reseña por turno, solo del cliente dueño del turno y solo si está Completado
export const createReview = async (req, res) => {
  const { rating, comment, appointmentId } = req.body;

  const clientId = req.user.clientId;
  if (!clientId) throw httpError(400, 'El usuario no está vinculado a un cliente válido.');

  const appointment = await Appointment.findOne({ where: { id: appointmentId, clientId } });
  if (!appointment) throw httpError(404, 'Turno no encontrado o no pertenece a este cliente.');
  if (appointment.status !== 'Completado') throw httpError(400, 'Solo puedes calificar turnos completados.');

  const existing = await Review.findOne({ where: { appointmentId } });
  if (existing) throw httpError(409, 'Ya calificaste este servicio. ¡Gracias!');

  const newReview = await Review.create({ rating, comment, clientId, appointmentId });
  res.status(201).json({ message: 'Reseña creada con éxito', review: newReview });
};

// Reseñas públicas para la landing: solo los campos necesarios
export const getReviews = async (req, res) => {
  const reviews = await Review.findAll({
    where: { showOnLanding: true },
    attributes: ['id', 'rating', 'comment', 'createdAt'],
    include: [{ model: Client, attributes: ['name'] }],
    order: [['createdAt', 'DESC']],
    limit: 20
  });
  res.status(200).json(reviews);
};

export const deleteReview = async (req, res) => {
  const review = await Review.findByPk(req.validParams.id);
  if (!review) throw httpError(404, 'Reseña no encontrada.');
  await review.destroy();
  res.status(200).json({ message: 'Reseña eliminada con éxito' });
};
