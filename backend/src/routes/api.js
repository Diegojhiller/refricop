import express from 'express';
import rateLimit from 'express-rate-limit';
import { register, login, getTechnicians, createStaffUser, changePassword, resetUserPassword } from '../controllers/authController.js';
import { getClients, createClient, updateClient, deleteClient } from '../controllers/clientController.js';
import { getStaff, getStockRequests, createStockRequest, resolveStockRequest, getAllReviews, updateReview } from '../controllers/adminController.js';
import { getCatalog, createCatalogItem, updateCatalogItem, deleteCatalogItem } from '../controllers/catalogController.js';
import { bookAppointment, createAppointment, getAppointments, updateAppointment, deleteAppointment } from '../controllers/appointmentController.js';
import { createQuery, getQueries, markQueryRead } from '../controllers/queryController.js';
import { createRepairWork, getRepairWorks, updateRepairWork, replaceRepairItems, uploadPhotos } from '../controllers/repairWorkController.js';
import { getFinances, createFinanceTransaction, updateFinanceTransaction, deleteFinanceTransaction, getDashboardStats, setMonthlyGoal } from '../controllers/financeController.js';
import { createReview, getReviews, deleteReview } from '../controllers/reviewController.js';
import { verifyToken, verifyRole } from '../middlewares/auth.js';
import { validateBody, validateParams } from '../middlewares/validate.js';
import upload from '../middlewares/upload.js';
import * as S from '../validation/schemas.js';

const router = express.Router();

// ---------- Límites de peticiones (rate limiting) ----------
const limiterMessage = (message) => ({ message });

// Login / registro: frena ataques de fuerza bruta
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: limiterMessage('Demasiados intentos. Intenta de nuevo en 15 minutos.')
});

// Formularios públicos: frena spam de turnos y consultas
const publicFormLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: limiterMessage('Demasiadas solicitudes. Intenta de nuevo más tarde.')
});

const STAFF = ['Admin', 'Technician'];
const ADMIN = ['Admin'];
const id = validateParams(S.idParam);

// ---------- Autenticación ----------
router.post('/auth/register', authLimiter, validateBody(S.registerSchema), register);
router.post('/auth/login', authLimiter, validateBody(S.loginSchema), login);
router.post('/users', verifyToken, verifyRole(ADMIN), validateBody(S.createStaffSchema), createStaffUser);
router.get('/technicians', verifyToken, verifyRole(STAFF), getTechnicians);
router.get('/users', verifyToken, verifyRole(ADMIN), getStaff);
router.put('/auth/password', authLimiter, verifyToken, validateBody(S.changePasswordSchema), changePassword);
router.post('/users/:id/reset-password', verifyToken, verifyRole(ADMIN), id, resetUserPassword);

// ---------- Público (Landing) ----------
router.post('/appointments/book', publicFormLimiter, validateBody(S.bookAppointmentSchema), bookAppointment);
router.post('/queries', publicFormLimiter, validateBody(S.createQuerySchema), createQuery);
router.get('/reviews', getReviews);

// ---------- Clientes ----------
router.get('/clients', verifyToken, verifyRole(STAFF), getClients);
// Un técnico no da de alta clientes sueltos: los carga al agendar (se vinculan por teléfono)
router.post('/clients', verifyToken, verifyRole(ADMIN), validateBody(S.createClientSchema), createClient);
router.put('/clients/:id', verifyToken, verifyRole(STAFF), id, validateBody(S.updateClientSchema), updateClient);
router.delete('/clients/:id', verifyToken, verifyRole(ADMIN), id, deleteClient);

// ---------- Catálogo (ver: cualquiera logueado; modificar: Admin) ----------
router.get('/catalog', verifyToken, getCatalog);
router.post('/catalog', verifyToken, verifyRole(ADMIN), validateBody(S.createCatalogSchema), createCatalogItem);
router.put('/catalog/:id', verifyToken, verifyRole(ADMIN), id, validateBody(S.updateCatalogSchema), updateCatalogItem);
router.delete('/catalog/:id', verifyToken, verifyRole(ADMIN), id, deleteCatalogItem);

// ---------- Pedidos de reposición de stock ----------
router.get('/stock-requests', verifyToken, verifyRole(STAFF), getStockRequests);
router.post('/stock-requests', verifyToken, verifyRole(STAFF), validateBody(S.createStockRequestSchema), createStockRequest);
router.put('/stock-requests/:id/approve', verifyToken, verifyRole(ADMIN), id, resolveStockRequest(true));
router.put('/stock-requests/:id/reject', verifyToken, verifyRole(ADMIN), id, resolveStockRequest(false));

// ---------- Consultas (lectura personal) ----------
router.get('/queries', verifyToken, verifyRole(STAFF), getQueries);
router.put('/queries/:id', verifyToken, verifyRole(STAFF), id, validateBody(S.markQuerySchema), markQueryRead);

// ---------- Turnos (los permisos finos por rol están en el controlador) ----------
router.get('/appointments', verifyToken, getAppointments);
router.post('/appointments', verifyToken, validateBody(S.createAppointmentSchema), createAppointment);
router.put('/appointments/:id', verifyToken, id, validateBody(S.updateAppointmentSchema), updateAppointment);
router.delete('/appointments/:id', verifyToken, verifyRole(ADMIN), id, deleteAppointment);

// ---------- Órdenes y fotos (el técnico solo accede a las de sus turnos) ----------
router.get('/works', verifyToken, verifyRole(STAFF), getRepairWorks);
router.post('/works', verifyToken, verifyRole(STAFF), validateBody(S.createRepairWorkSchema), createRepairWork);
router.put('/works/:id', verifyToken, verifyRole(STAFF), id, validateBody(S.updateRepairWorkSchema), updateRepairWork);
router.put('/works/:id/items', verifyToken, verifyRole(STAFF), id, validateBody(S.replaceItemsSchema), replaceRepairItems);
router.post('/works/photos', verifyToken, verifyRole(STAFF), upload.array('photos', 5), uploadPhotos);

// ---------- Finanzas y estadísticas (Admin) ----------
router.get('/finances', verifyToken, verifyRole(ADMIN), getFinances);
router.post('/finances/transactions', verifyToken, verifyRole(ADMIN), validateBody(S.createFinanceSchema), createFinanceTransaction);
router.put('/finances/transactions/:id', verifyToken, verifyRole(ADMIN), id, validateBody(S.updateFinanceSchema), updateFinanceTransaction);
router.delete('/finances/transactions/:id', verifyToken, verifyRole(ADMIN), id, deleteFinanceTransaction);

router.get('/dashboard/stats', verifyToken, verifyRole(ADMIN), getDashboardStats);
router.put('/settings/monthly-goal', verifyToken, verifyRole(ADMIN), validateBody(S.monthlyGoalSchema), setMonthlyGoal);

// ---------- Reseñas ----------
router.post('/reviews', verifyToken, verifyRole(['Client']), validateBody(S.createReviewSchema), createReview);
router.get('/reviews/all', verifyToken, verifyRole(ADMIN), getAllReviews);
router.put('/reviews/:id', verifyToken, verifyRole(ADMIN), id, validateBody(S.updateReviewSchema), updateReview);
router.delete('/reviews/:id', verifyToken, verifyRole(ADMIN), id, deleteReview);

export default router;
