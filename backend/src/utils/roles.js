// Helpers de permisos por rol
export const isAdmin = (user) => user?.role === 'Admin';
export const isTechnician = (user) => user?.role === 'Technician';
export const isClient = (user) => user?.role === 'Client';

// ¿El valor enviado cambia el valor actual? (para permitir que un formulario reenvíe datos sin cambios)
export const changes = (current, incoming) => {
  if (incoming === undefined) return false;
  if (current instanceof Date || incoming instanceof Date) {
    const a = current ? new Date(current).getTime() : null;
    const b = incoming ? new Date(incoming).getTime() : null;
    return a !== b;
  }
  if (typeof current === 'string' && typeof incoming === 'number') return parseFloat(current) !== incoming;
  return (current ?? null) !== (incoming ?? null);
};
