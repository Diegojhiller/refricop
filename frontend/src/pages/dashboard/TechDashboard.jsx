import React, { useContext, useEffect, useState } from 'react';
import { Wrench, Calendar, MapPin, Phone, CheckCircle } from 'lucide-react';
import { AuthContext } from '../../context/authContextValue';
import api, { getErrorMessage } from '../../api/axios';
import StatusBadge from '../../components/StatusBadge';
import { statusColor } from '../../utils/status';
import { formatDateTimeLong } from '../../utils/format';
import { notifyError } from '../../utils/notify';
import { confirmDialog } from '../../utils/confirm';
import { useAppointments } from './useAppointments';
import HistoryToggle from './HistoryToggle';
import CloseServiceForm from './CloseServiceForm';

const mapsUrl = (address) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;

const TechDashboard = () => {
  const { user } = useContext(AuthContext);
  const { active, past, loading, reload } = useAppointments();
  const [catalogItems, setCatalogItems] = useState([]);
  const [closing, setClosing] = useState(null);
  const [showHistory, setShowHistory] = useState(false);

  useEffect(() => {
    api.get('/catalog').then(({ data }) => setCatalogItems(data)).catch(console.error);
  }, []);

  const setStatus = async (id, status, errorText) => {
    try {
      await api.put(`/appointments/${id}`, { status });
      reload();
    } catch (err) {
      notifyError(getErrorMessage(err, errorText));
    }
  };

  const handleCancel = async (id) => {
    const ok = await confirmDialog({ title: 'Cancelar visita', message: '¿Seguro que deseas cancelar esta visita? El cliente deberá pedir un nuevo turno.', confirmText: 'Sí, cancelar', cancelText: 'Volver', danger: true });
    if (ok) setStatus(id, 'Cancelado', 'Error al cancelar turno');
  };

  if (loading) return <div className="loading-state">Cargando agenda técnica...</div>;

  const visible = showHistory ? [...active, ...past] : active;

  return (
    <div className="page-fade">
      <h1 style={{ marginBottom: 8 }}>Mi Agenda de Visitas</h1>
      <p className="mb-lg" style={{ color: 'var(--text-secondary)' }}>
        Técnico asignado: <strong style={{ color: 'var(--accent-cyan)' }}>{user?.name}</strong>
      </p>

      {closing && (
        <CloseServiceForm
          key={closing.id}
          appointment={closing}
          catalogItems={catalogItems}
          onClose={() => setClosing(null)}
          onSaved={() => { setClosing(null); reload(); }}
        />
      )}

      <div className="stack text-left">
        <h2 style={{ fontSize: '1.15rem' }}>Próximas visitas ({active.length})</h2>
        {visible.map(appt => {
          const phone = appt.clientPhoneStr || appt.Client?.phone;
          const address = appt.clientAddressStr || appt.Client?.address;
          const isOpen = appt.status !== 'Completado' && appt.status !== 'Cancelado';
          return (
            <div key={appt.id} className="glass-panel appt-card hover-lift" style={{ '--status-color': statusColor(appt.status) }}>
              <div className="row-between row-top">
                <div>
                  <span className="appt-card-id">Turno #{appt.id}</span>
                  <h3>{appt.clientNameStr || appt.Client?.name}</h3>
                </div>
                <StatusBadge status={appt.status} />
              </div>

              <p className="muted-text" style={{ marginTop: 12 }}>📝 Falla reportada: <strong>{appt.notes}</strong></p>

              <div className="appt-meta appt-meta-stack">
                {phone && <a href={`tel:${phone}`}><Phone size={14} /> Llamar: {phone}</a>}
                {address && (
                  <a href={mapsUrl(address)} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--accent-blue)' }}>
                    <MapPin size={14} /> Dirección: {address}
                  </a>
                )}
                <span><Calendar size={14} /> Pactado para: {formatDateTimeLong(appt.date)} hs</span>
              </div>

              {isOpen && (
                <div className="row">
                  {appt.status === 'Confirmado' && (
                    <button type="button" className="btn-primary btn-sm" onClick={() => setStatus(appt.id, 'En Curso', 'Error al iniciar servicio')}>
                      <CheckCircle size={14} /> Iniciar Servicio
                    </button>
                  )}
                  {appt.status === 'En Curso' && (
                    <button type="button" className="btn-primary btn-sm btn-success" onClick={() => setClosing(appt)}>
                      <Wrench size={14} /> Completar y Reportar
                    </button>
                  )}
                  <button type="button" className="btn-secondary btn-sm" onClick={() => handleCancel(appt.id)}>Cancelar Visita</button>
                </div>
              )}
            </div>
          );
        })}
        {active.length === 0 && <p className="empty-state">No tenés visitas pendientes asignadas.</p>}
        <HistoryToggle count={past.length} open={showHistory} onToggle={() => setShowHistory(!showHistory)} />
      </div>
    </div>
  );
};

export default TechDashboard;
