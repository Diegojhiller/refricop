import axios from 'axios';

export const API_HOST = import.meta.env.VITE_API_URL || `http://${window.location.hostname}:5000`;

const api = axios.create({
  baseURL: `${API_HOST}/api`,
});

// --- Indicador global de "guardando" ---
// Mientras hay una petición que modifica datos (POST/PUT/DELETE) en curso, se marca
// <body data-busy>. El CSS deshabilita los botones para evitar dobles envíos.
let pendingMutations = 0;
const setBusy = (delta) => {
  pendingMutations = Math.max(0, pendingMutations + delta);
  if (pendingMutations > 0) document.body.dataset.busy = 'true';
  else delete document.body.dataset.busy;
};
const isMutation = (config) => ['post', 'put', 'patch', 'delete'].includes((config.method || '').toLowerCase());

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('ref_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  if (isMutation(config)) {
    config.__tracked = true;
    setBusy(1);
  }
  return config;
});

api.interceptors.response.use(
  (response) => {
    if (response.config.__tracked) setBusy(-1);
    return response;
  },
  (error) => {
    if (error.config?.__tracked) setBusy(-1);

    // Sesión vencida o inválida: se cierra y se vuelve al login
    const isAuthCall = error.config?.url?.startsWith('/auth/');
    if (error.response?.status === 401 && !isAuthCall && localStorage.getItem('ref_token')) {
      localStorage.removeItem('ref_token');
      localStorage.removeItem('ref_user');
      window.location.assign('/login?expired=1');
    }
    return Promise.reject(error);
  }
);

// Devuelve un mensaje legible a partir de un error de la API
export const getErrorMessage = (error, fallback = 'Ocurrió un error. Intenta nuevamente.') => {
  const data = error?.response?.data;
  if (!error?.response) return 'No se pudo conectar con el servidor.';
  if (data?.errors?.length) {
    return `${data.message || 'Datos inválidos'}: ${data.errors.map(e => e.message).join(' · ')}`;
  }
  return data?.message || data?.error || fallback;
};

export default api;
