import axios from 'axios';

export const API_HOST = import.meta.env.VITE_API_URL || `http://${window.location.hostname}:5000`;

const api = axios.create({
  baseURL: `${API_HOST}/api`,
});

// Interceptor para inyectar token
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('ref_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Devuelve un mensaje legible a partir de un error de la API
export const getErrorMessage = (error, fallback = 'Ocurrió un error. Intenta nuevamente.') => {
  const data = error?.response?.data;
  if (!error?.response) return 'No se pudo conectar con el servidor.';
  if (data?.errors?.length) {
    return `${data.message || 'Datos inválidos'}:\n${data.errors.map(e => `• ${e.message}`).join('\n')}`;
  }
  return data?.message || data?.error || fallback;
};

export default api;
