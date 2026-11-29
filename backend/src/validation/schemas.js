import { z } from 'zod';

// Mensajes por defecto en español (los propios de cada campo tienen prioridad)
z.config(z.locales.es());

// ---------- Helpers ----------
// Texto opcional: acepta '', null o undefined y los normaliza a null
const optText = (max) => z.preprocess(
  v => (v === '' || v === undefined ? null : v),
  z.string().trim().max(max, `Máximo ${max} caracteres`).nullable()
).optional();

const reqText = (min, max) => z.string({ error: 'Campo obligatorio' })
  .trim()
  .min(min, `Mínimo ${min} caracteres`)
  .max(max, `Máximo ${max} caracteres`);

// ID opcional: '', null → null
const optId = z.preprocess(
  v => (v === '' || v === undefined ? null : v),
  z.coerce.number().int().positive().nullable()
).optional();

const reqId = z.coerce.number({ error: 'ID inválido' }).int().positive('ID inválido');

const optEmail = z.preprocess(
  v => (v === '' || v === undefined ? null : v),
  z.string().trim().toLowerCase().email('Email inválido').max(150).nullable()
).optional();

const date = z.coerce.date({ error: 'Fecha inválida' })
  .refine(d => !Number.isNaN(d.getTime()), 'Fecha inválida');

// No se aceptan turnos en el pasado (margen de 1 hora por diferencias de reloj)
const futureDate = date.refine(d => d.getTime() >= Date.now() - 60 * 60 * 1000, 'La fecha no puede estar en el pasado');

const password = z.string({ error: 'Campo obligatorio' })
  .min(8, 'La contraseña debe tener al menos 8 caracteres')
  .max(100, 'Máximo 100 caracteres');

const equipment = {
  equipmentBrand: optText(100),
  equipmentModel: optText(100),
  equipmentFrigocalories: optText(50)
};

export const APPOINTMENT_STATUS = ['Solicitado', 'Confirmado', 'En Curso', 'Completado', 'Cancelado'];
export const WORK_STATUS = ['En Progreso', 'Finalizado', 'Esperando Repuestos'];
export const EQUIPMENT_TYPES = ['Aire Split', 'Aire Ventana', 'Lavarropas Frontal', 'Otro'];
export const CATALOG_CATEGORIES = ['Aire Split', 'Aire Ventana', 'Lavarropas Frontal', 'General'];

// ---------- Parámetros ----------
export const idParam = z.object({ id: reqId });

// ---------- Auth / Usuarios ----------
// Nota: no se acepta "role". Todo registro público crea un Cliente.
export const registerSchema = z.object({
  name: reqText(2, 100),
  email: z.string().trim().toLowerCase().email('Email inválido').max(150),
  password,
  phone: optText(40),
  address: optText(200)
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().max(150),
  password: z.string().max(100)
});

// Alta de personal (solo Admin)
export const createStaffSchema = z.object({
  name: reqText(2, 100),
  email: z.string().trim().toLowerCase().email('Email inválido').max(150),
  password,
  role: z.enum(['Admin', 'Technician'])
});

export const changePasswordSchema = z.object({
  currentPassword: z.string({ error: 'Campo obligatorio' }).min(1, 'Campo obligatorio').max(100),
  newPassword: password
});

// ---------- Turnos ----------
// Reserva pública (sin login): nunca acepta técnico ni estado
export const bookAppointmentSchema = z.object({
  date: futureDate,
  clientName: reqText(2, 100),
  clientPhone: reqText(6, 40),
  clientAddress: reqText(3, 200),
  notes: optText(1000),
  latitude: z.coerce.number().min(-90).max(90).nullable().optional(),
  longitude: z.coerce.number().min(-180).max(180).nullable().optional(),
  ...equipment
});

export const createAppointmentSchema = z.object({
  date: futureDate,
  notes: optText(1000),
  clientId: optId,
  technicianId: optId,
  clientName: optText(100),
  clientPhone: optText(40),
  clientAddress: optText(200),
  ...equipment
});

export const updateAppointmentSchema = z.object({
  status: z.enum(APPOINTMENT_STATUS).optional(),
  date: date.optional(),
  notes: optText(1000),
  clientId: optId,
  technicianId: optId,
  clientName: optText(100),
  clientPhone: optText(40),
  clientAddress: optText(200),
  ...equipment
});

// ---------- Clientes ----------
export const createClientSchema = z.object({
  name: reqText(2, 100),
  phone: reqText(6, 40),
  address: reqText(3, 200),
  email: optEmail,
  notes: optText(2000)
});

// ---------- Catálogo ----------
const catalogFields = {
  name: reqText(2, 150),
  description: optText(2000),
  defaultPrice: z.coerce.number().min(0, 'El precio no puede ser negativo').max(100_000_000),
  category: z.enum(CATALOG_CATEGORIES),
  stock: z.coerce.number().int().min(0, 'El stock no puede ser negativo').max(1_000_000)
};

export const createCatalogSchema = z.object({
  ...catalogFields,
  category: catalogFields.category.default('General'),
  stock: catalogFields.stock.default(0)
});

// Sin defaults: en zod 4 .partial() aplicaría el default y una edición parcial pisaría categoría y stock
export const updateCatalogSchema = z.object(catalogFields).partial();

// ---------- Órdenes de trabajo ----------
export const createRepairWorkSchema = z.object({
  appointmentId: reqId,
  equipmentType: z.enum(EQUIPMENT_TYPES),
  diagnosis: optText(5000),
  status: z.enum(WORK_STATUS).default('En Progreso'),
  items: z.array(z.object({
    serviceCatalogId: reqId,
    quantity: z.coerce.number().int().min(1, 'Cantidad mínima 1').max(1000),
    // Solo el Admin puede fijar un precio distinto al del catálogo
    priceApplied: z.coerce.number().min(0).max(100_000_000).optional()
  })).max(50).default([]),
  ...equipment
});

export const updateRepairWorkSchema = z.object({
  status: z.enum(WORK_STATUS).optional(),
  totalCost: z.coerce.number().min(0, 'El costo no puede ser negativo').max(100_000_000).optional(),
  diagnosis: optText(5000),
  equipmentType: z.enum(EQUIPMENT_TYPES).optional(),
  ...equipment
});

export const uploadPhotosSchema = z.object({ repairWorkId: reqId });

// ---------- Consultas públicas ----------
export const createQuerySchema = z.object({
  name: reqText(1, 100),
  email: optEmail,
  phone: optText(40),
  message: reqText(3, 2000)
});

// ---------- Reseñas ----------
export const createReviewSchema = z.object({
  rating: z.coerce.number().int().min(1).max(5),
  comment: optText(1000),
  appointmentId: reqId
});

// ---------- Finanzas ----------
export const createFinanceSchema = z.object({
  description: reqText(1, 200),
  amount: z.coerce.number().positive('El monto debe ser mayor a 0').max(100_000_000),
  type: z.enum(['Ingreso', 'Egreso']),
  date: date.optional()
});

export const updateFinanceSchema = createFinanceSchema.partial();

// ---------- Fase 1: nuevos endpoints ----------
export const updateClientSchema = createClientSchema.partial();

export const replaceItemsSchema = z.object({
  items: createRepairWorkSchema.shape.items
});

export const markQuerySchema = z.object({
  read: z.boolean().default(true)
});

export const updateReviewSchema = z.object({
  showOnLanding: z.boolean()
});

export const createStockRequestSchema = z.object({
  serviceCatalogId: reqId,
  quantity: z.coerce.number().int().min(1, 'Cantidad mínima 1').max(10000),
  notes: optText(1000)
});

export const monthlyGoalSchema = z.object({
  value: z.coerce.number().min(0, 'La meta no puede ser negativa').max(100_000_000_000)
});
