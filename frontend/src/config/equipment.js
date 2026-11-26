// Tipos de equipo y estados de una orden (los mismos que valida el servidor)
export const EQUIPMENT_TYPES = ['Aire Split', 'Aire Ventana', 'Lavarropas Frontal', 'Otro'];
export const WORK_STATUSES = ['En Progreso', 'Esperando Repuestos', 'Finalizado'];

export const isAirType = (type = '') => type.startsWith('Aire');

// Categorías del catálogo; "General" es mano de obra (no lleva stock)
export const CATALOG_CATEGORIES = ['Aire Split', 'Aire Ventana', 'Lavarropas Frontal', 'General'];
export const tracksStock = (item) => item.category !== 'General';
