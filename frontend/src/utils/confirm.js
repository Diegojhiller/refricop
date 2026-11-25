// Registro del diálogo de confirmación (el componente ConfirmHost se registra al montarse).
// Uso: if (await confirmDialog({ message: '¿Seguro?', danger: true })) { ... }
let openDialog = null;

export const registerConfirmHost = (fn) => { openDialog = fn; };

export const confirmDialog = (options) => {
  const opts = typeof options === 'string' ? { message: options } : options;
  if (!openDialog) return Promise.resolve(window.confirm(opts.message));
  return new Promise((resolve) => openDialog({ ...opts, resolve }));
};
