// Formatos unificados en español de Argentina
const LOCALE = 'es-AR';

const toDate = (value) => (value instanceof Date ? value : new Date(value));
const valid = (d) => d instanceof Date && !Number.isNaN(d.getTime());

// "25 nov, 10:00"
export const formatDateTime = (value) => {
  const d = toDate(value);
  if (!valid(d)) return '—';
  return d.toLocaleString(LOCALE, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false });
};

// "mié 25 nov 2026, 10:00"
export const formatDateTimeLong = (value) => {
  const d = toDate(value);
  if (!valid(d)) return '—';
  return d.toLocaleString(LOCALE, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });
};

// "25/11/2026"
export const formatDate = (value) => {
  const d = toDate(value);
  if (!valid(d)) return '—';
  return d.toLocaleDateString(LOCALE);
};

// "$ 25.000"
export const formatMoney = (value) => {
  const n = Number(value) || 0;
  return `$${n.toLocaleString(LOCALE, { maximumFractionDigits: 2 })}`;
};

// Fecha local "AAAA-MM-DD" (sin el corrimiento de zona horaria de toISOString)
export const toLocalDateInput = (value = new Date()) => {
  const d = toDate(value);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
