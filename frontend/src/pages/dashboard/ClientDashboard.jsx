import React, { useContext, useState } from 'react';
import { Link } from 'react-router-dom';
import { Wrench, PlusCircle, Activity } from 'lucide-react';
import { AuthContext } from '../../context/authContextValue';
import api, { getErrorMessage } from '../../api/axios';
import StatusBadge from '../../components/StatusBadge';
import { statusColor } from '../../utils/status';
import { formatDateTimeLong } from '../../utils/format';
import { notifySuccess, notifyError } from '../../utils/notify';
import { confirmDialog } from '../../utils/confirm';
import { useAppointments } from './useAppointments';
import HistoryToggle from './HistoryToggle';
import { BookVisitModal, ReviewModal } from './ClientModals';

const MiniStat = ({ label, value, color }) => (
  <div className="glass-panel stat-card" style={{ '--kpi-color': color }}>
    <div>
      <h3>{label}</h3>
      <p className="stat-value" style={{ fontSize: '1.8rem' }}>{value}</p>
    </div>
  </div>
);

const ClientDashboard = () => {
  const { user } = useContext(AuthContext);
  const { active, past, loading, reload } = useAppointments();
  const [showBook, setShowBook] = useState(false);
  const [reviewApptId, setReviewApptId] = useState(null);
  const [showHistory, setShowHistory] = useState(false);

  const handleCancel = async (id) => {
    const ok = await confirmDialog({ title: 'Cancelar solicitud', message: '¿Seguro que deseas cancelar esta solicitud de turno?', confirmText: 'Sí, cancelar', cancelText: 'Volver', danger: true });
    if (!ok) return;
    try {
      await api.put(`/appointments/${id}`, { status: 'Cancelado' });
      notifySuccess('Turno cancelado correctamente.');
      reload();
    } catch (err) {
      notifyError(getErrorMessage(err, 'Error al cancelar el turno.'));
    }
  };

  if (loading) return <div className="loading-state">Cargando tus datos...</div>;

  const all = [...active, ...past];
  const count = (...statuses) => all.filter(a => statuses.includes(a.status)).length;
  const visible = showHistory ? all : active;

  return (
    <div className="page-fade">
      {showBook && <BookVisitModal onClose={() => setShowBook(false)} onSaved={() => { setShowBook(false); reload(); }} />}
      {reviewApptId && (
        <ReviewModal appointmentId={reviewApptId} onClose={() => setReviewApptId(null)} onSaved={() => { setReviewApptId(null); reload(); }} />
      )}

      <div className="page-header mb-lg">
        <div>
          <h1>¡Hola, {user?.name}!</h1>
          <p>Bienvenido a tu panel de control de Refricop.</p>
        </div>
      </div>

      <div className="card-grid mb-lg">
        <MiniStat label="Turnos Solicitados" value={count('Solicitado')} color="var(--warning)" />
        <MiniStat label="Visitas Confirmadas" value={count('Confirmado', 'En Curso')} color="var(--accent-cyan)" />
        <MiniStat label="Servicios Completados" value={count('Completado')} color="var(--success)" />
      </div>

      <div className="mb-lg">
        <h2 className="section-title">Acciones Rápidas</h2>
        <div className="card-grid">
          <button type="button" className="glass-panel action-card hover-lift" onClick={() => setShowBook(true)}>
            <PlusCircle color="var(--accent-cyan)" size={24} />
            <div><strong>Solicitar Visita Técnica</strong><span>Agendar revisión de equipo</span></div>
          </button>
          <Link to="/catalog" className="glass-panel action-card hover-lift">
            <Wrench color="var(--accent-blue)" size={24} />
            <div><strong>Catálogo de Precios</strong><span>Ver tarifas de reparaciones</span></div>
          </Link>
        </div>
      </div>

      <div className="glass-panel">
        <h2 className="panel-title"><Activity color="var(--accent-cyan)" size={20} /> Mis Turnos y Reparaciones</h2>

        <div className="stack text-left">
          {visible.map(appt => (
            <div key={appt.id} className="glass-panel appt-card" style={{ '--status-color': statusColor(appt.status) }}>
              <div className="row-between row-top">
                <div>
                  <span className="appt-card-id">Turno #{appt.id}</span>
                  <h3>🛠️ {appt.notes}</h3>
                </div>
                <StatusBadge status={appt.status} />
              </div>

              <div className="appt-meta">
                <span>📅 Fecha: <strong>{formatDateTimeLong(appt.date)} hs</strong></span>
                <span>📍 Dirección registrada: {appt.clientAddressStr || appt.Client?.address}</span>
                {appt.User && <span>👨‍🔧 Técnico: <strong>{appt.User.name}</strong></span>}
              </div>

              {(appt.equipmentBrand || appt.equipmentModel || appt.equipmentFrigocalories) && (
                <div className="equipment-info">
                  {appt.equipmentBrand && <span>🏷️ Marca: <strong>{appt.equipmentBrand}</strong></span>}
                  {appt.equipmentModel && <span>📦 Modelo: <strong>{appt.equipmentModel}</strong></span>}
                  {appt.equipmentFrigocalories && <span>❄️ Frigorías: <strong>{appt.equipmentFrigocalories} frig.</strong></span>}
                </div>
              )}

              <div className="row">
                {appt.status === 'Completado' && appt.Review && (
                  <span style={{ fontSize: '0.85rem', color: 'var(--warning)' }}>
                    {'★'.repeat(appt.Review.rating)}{'☆'.repeat(5 - appt.Review.rating)} Ya calificaste este servicio
                  </span>
                )}
                {appt.status === 'Completado' && !appt.Review && (
                  <button type="button" className="btn-primary btn-sm btn-warning" onClick={() => setReviewApptId(appt.id)}>
                    ★ Calificar Servicio / Dejar Reseña
                  </button>
                )}
                {appt.status === 'Solicitado' && (
                  <button type="button" className="btn-secondary btn-sm btn-outline-danger" onClick={() => handleCancel(appt.id)}>
                    Cancelar Solicitud
                  </button>
                )}
              </div>
            </div>
          ))}

          {active.length === 0 && (
            <p className="empty-state">No tenés turnos pendientes. Tocá &quot;Solicitar Visita Técnica&quot; para pedir uno.</p>
          )}
          <HistoryToggle count={past.length} open={showHistory} onToggle={() => setShowHistory(!showHistory)} />
        </div>
      </div>
    </div>
  );
};

export default ClientDashboard;
