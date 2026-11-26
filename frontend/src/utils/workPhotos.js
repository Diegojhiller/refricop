import api, { API_HOST } from '../api/axios';

// Sube fotos a una orden de trabajo ya creada
export const uploadWorkPhotos = async (workId, files) => {
  const formData = new FormData();
  formData.append('repairWorkId', workId);
  files.forEach(file => formData.append('photos', file));
  const { data } = await api.post('/works/photos', formData, { headers: { 'Content-Type': 'multipart/form-data' } });
  return data.photos;
};

// Las fotos en la nube ya traen la URL completa; las locales son rutas del servidor
export const photoUrl = (url = '') => (/^https?:\/\//.test(url) ? url : `${API_HOST}${url}`);
