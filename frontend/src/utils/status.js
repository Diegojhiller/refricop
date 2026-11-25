// Colores únicos para cada estado, en toda la app
const STATUS_TONES = {
  // Turnos
  'Solicitado': 'warning',
  'Confirmado': 'info',
  'En Curso': 'progress',
  'Completado': 'success',
  'Cancelado': 'muted',
  // Órdenes de trabajo
  'En Progreso': 'progress',
  'Esperando Repuestos': 'warning',
  'Finalizado': 'success'
};

const TONE_COLORS = {
  warning: 'var(--warning)',
  info: 'var(--accent-cyan)',
  progress: 'var(--accent-blue)',
  success: 'var(--success)',
  muted: 'var(--text-secondary)'
};

export const statusTone = (status) => STATUS_TONES[status] || 'muted';

// Color de acento (borde izquierdo de tarjetas) según el estado
export const statusColor = (status) => TONE_COLORS[statusTone(status)];
