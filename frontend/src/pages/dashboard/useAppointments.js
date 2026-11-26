import { useCallback, useEffect, useState } from 'react';
import api from '../../api/axios';

const ACTIVE_STATUS = ['Solicitado', 'Confirmado', 'En Curso'];

// Turnos visibles para el usuario (el servidor filtra por rol)
export const useAppointments = () => {
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    try {
      const { data } = await api.get('/appointments');
      setAppointments(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { reload(); }, [reload]);

  // Activos (el más próximo primero) e historial (el más reciente primero)
  const active = appointments
    .filter(a => ACTIVE_STATUS.includes(a.status))
    .sort((a, b) => new Date(a.date) - new Date(b.date));
  const past = appointments
    .filter(a => !ACTIVE_STATUS.includes(a.status))
    .sort((a, b) => new Date(b.date) - new Date(a.date));

  return { active, past, loading, reload };
};
