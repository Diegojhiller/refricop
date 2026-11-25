import { toast } from 'react-toastify';

// Avisos no bloqueantes (reemplazan a window.alert)
const base = { position: 'top-right', autoClose: 4000, theme: 'colored' };

export const notifySuccess = (message) => toast.success(message, base);
export const notifyError = (message) => toast.error(message, { ...base, autoClose: 6000 });
export const notifyInfo = (message) => toast.info(message, base);
