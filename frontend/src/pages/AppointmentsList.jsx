import React, { useCallback, useContext, useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { CheckCircle, Edit, CalendarPlus, MapPin, Trash2 } from 'lucide-react';
import api, { getErrorMessage } from '../api/axios';
import { AuthContext } from '../context/authContextValue';
import { formatDateTimeLong } from '../utils/format';
import { notifySuccess, notifyError } from '../utils/notify';
import { confirmDialog } from '../utils/confirm';
import StatusBadge from '../components/StatusBadge';
import NewAppointmentForm from './appointments/NewAppointmentForm';
import EditAppointmentModal from './appointments/EditAppointmentModal';

const VIEW_FILTERS = [
  { id: 'activos', label: 'Activos', match: a => ['Solicitado', 'Confirmado', 'En Curso'].includes(a.status) },
  { id: 'solicitados', label: 'Por confirmar', match: a => a.status === 'Solicitado' },
  { id: 'completados', label: 'Completados', match: a => a.status === 'Completado' },
  { id: 'cancelados', label: 'Cancelados', match: a => a.status === 'Cancelado' },
  { id: 'todos', label: 'Todos', match: () => true }
];

const mapsUrl = (address) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;

const AppointmentsList = () => {
  const { user } = useContext(AuthContext);
  const isAdmin = user?.role === 'Admin';
  const location = useLocation();
  const navigate = useNavigate();
  const [appointments, setAppointments] = useState([]);
  const [clients, setClients] = useState([]);
  const [technicians, setTechnicians] = useState([]);
  const [manualViewFilter, setManualViewFilter] = useState('activos');
  const [showNew, setShowNew] = useState(() => new URLSearchParams(location.search).get('new') === '1');
  const [editing, setEditing] = useState(null);
  const requestedStatus = new URLSearchParams(location.search).get('status');
  const viewFilter = requestedStatus === 'Solicitado' ? 'solicitados' : manualViewFilter;
  const openId = Number(new URLSearchParams(location.search).get('open'));

  const loadAppointments = useCallback(() => api.get('/appointments')
    .then(({ data }) => { setAppointments(data); return data; })
    .catch(err => { console.error(err); return []; }), []);

  useEffect(() => {
    // Clientes para el autocompletado y técnicos para asignar
    api.get('/clients').then(({ data }) => setClients(data)).catch(console.error);
    api.get('/technicians').then(({ data }) => setTechnicians(data)).catch(console.error);
  }, []);

  // `?open=<id>` (desde la campana de notificaciones) abre ese turno para editarlo
  useEffect(() => {
    loadAppointments().then(list => {
      const appt = openId && list.find(a => a.id === openId);
      if (appt) setEditing(appt);
    });
  }, [openId, loadAppointments]);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get('new') !== '1') return;
    params.delete('new');
    const search = params.toString();
    navigate({ pathname: location.pathname, search: search ? `?${search}` : '' }, { replace: true });
  }, [location.pathname, location.search, navigate]);

  const selectViewFilter = (filterId) => {
    setManualViewFilter(filterId);
    const params = new URLSearchParams(location.search);
    if (filterId === 'solicitados') params.set('status', 'Solicitado');
    else params.delete('status');
    const search = params.toString();
    navigate({ pathname: location.pathname, search: search ? `?${search}` : '' }, { replace: true });
  };

  const handleConfirm = async (id) => {
    try {
      await api.put(`/appointments/${id}`, { status: 'Confirmado' });
      loadAppointments();
    } catch (err) {
      notifyError(getErrorMessage(err, 'Error confirmando el turno'));
    }
  };

  const handleDelete = async (id) => {
    const ok = await confirmDialog({ title: 'Eliminar turno', message: 'Se borrará el turno junto con su orden de trabajo, fotos y reseña. Esta acción no se puede deshacer.', confirmText: 'Eliminar', danger: true });
    if (!ok) return;
    try {
      await api.delete(`/appointments/${id}`);
      notifySuccess('Turno eliminado correctamente.');
      setAppointments(prev => prev.filter(a => a.id !== id));
    } catch (err) {
      notifyError(getErrorMessage(err, 'Error al eliminar el turno.'));
    }
  };

  const activeFilter = VIEW_FILTERS.find(f => f.id === viewFilter);
  const visible = appointments
    .filter(activeFilter.match)
    // Activos: el más próximo primero. Historial: el más reciente primero.
    .sort((x, y) => (['activos', 'solicitados'].includes(viewFilter) ? 1 : -1) * (new Date(x.date) - new Date(y.date)));

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Turnos</h1>
          <p>Agenda de visitas a domicilio.</p>
        </div>
        <button type="button" className="btn-primary row" onClick={() => setShowNew(true)}>
          <CalendarPlus size={18} /> Agendar turno
        </button>
      </div>

      {showNew && (
        <NewAppointmentForm
          clients={clients}
          technicians={technicians}
          onClose={() => setShowNew(false)}
          onSaved={() => { setShowNew(false); loadAppointments(); }}
        />
      )}

      <div className="glass-panel animate-fade-in">
        <div className="row" style={{ marginBottom: 8 }} role="tablist" aria-label="Filtrar turnos">
          {VIEW_FILTERS.map(f => (
            <button key={f.id} type="button" role="tab" aria-selected={viewFilter === f.id}
              className={`${viewFilter === f.id ? 'btn-primary' : 'btn-secondary'} btn-sm allow-busy`}
              onClick={() => selectViewFilter(f.id)}>
              {f.label} ({appointments.filter(f.match).length})
            </button>
          ))}
        </div>
        <div className="table-container">
          <table>
            <thead>
              <tr>
                <th>Fecha/Hora</th>
                <th>Cliente</th>
                <th>Contacto</th>
                <th>Dirección</th>
                <th>Síntomas / Notas</th>
                <th>Técnico</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {visible.map(a => {
                const address = a.clientAddressStr || a.Client?.address;
                return (
                  <tr key={a.id}>
                    <td data-label="Fecha/Hora" style={{ fontWeight: 500 }}>{formatDateTimeLong(a.date)}</td>
                    <td data-label="Cliente">{a.clientNameStr || a.Client?.name}</td>
                    <td data-label="Contacto">{a.clientPhoneStr || a.Client?.phone}</td>
                    <td data-label="Dirección">
                      {address ? (
                        <a href={mapsUrl(address)} target="_blank" rel="noopener noreferrer" className="row" title="Abrir en Google Maps"
                          style={{ color: 'var(--accent-cyan)', textDecoration: 'none', gap: 4, justifyContent: 'flex-end', flexWrap: 'nowrap' }}>
                          <MapPin size={14} /> {address}
                        </a>
                      ) : 'Sin domicilio'}
                    </td>
                    <td data-label="Síntomas / Notas" style={{ maxWidth: 250 }}>
                      <div style={{ fontWeight: 500, textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }} title={a.notes}>{a.notes}</div>
                      {(a.equipmentBrand || a.equipmentModel || a.equipmentFrigocalories) && (
                        <div className="row" style={{ fontSize: '0.75rem', color: 'var(--accent-cyan)', marginTop: 4 }}>
                          {a.equipmentBrand && <span>🏷️ {a.equipmentBrand}</span>}
                          {a.equipmentModel && <span>📦 {a.equipmentModel}</span>}
                          {a.equipmentFrigocalories && <span>❄️ {a.equipmentFrigocalories} frig.</span>}
                        </div>
                      )}
                    </td>
                    <td data-label="Técnico" style={{ fontWeight: 500, color: 'var(--accent-blue)' }}>
                      {a.User?.name || <span className="muted-text">Sin asignar</span>}
                    </td>
                    <td data-label="Estado"><StatusBadge status={a.status} /></td>
                    <td data-label="Acciones">
                      <div className="row" style={{ justifyContent: 'flex-end' }}>
                        {a.status === 'Solicitado' && (
                          <button type="button" className="icon-action" style={{ color: 'var(--success)' }} onClick={() => handleConfirm(a.id)} title="Confirmar turno" aria-label="Confirmar turno">
                            <CheckCircle size={18} />
                          </button>
                        )}
                        <button type="button" className="icon-action primary allow-busy" onClick={() => setEditing(a)} title="Editar turno" aria-label="Editar turno">
                          <Edit size={18} />
                        </button>
                        {isAdmin && (
                          <button type="button" className="icon-action danger" onClick={() => handleDelete(a.id)} title="Eliminar turno" aria-label="Eliminar turno">
                            <Trash2 size={18} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {visible.length === 0 && (
                <tr><td colSpan="8" className="empty-state">No hay turnos en esta vista.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {editing && (
        <EditAppointmentModal
          key={editing.id}
          appointment={editing}
          technicians={technicians}
          isAdmin={isAdmin}
          onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); loadAppointments(); }}
        />
      )}
    </div>
  );
};

export default AppointmentsList;
