import React, { useCallback, useContext, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Wrench, Calendar, Users, DollarSign, Trash2, PlusCircle, Activity, Package } from 'lucide-react';
import { AuthContext } from '../../context/authContextValue';
import api, { getErrorMessage } from '../../api/axios';
import StatusBadge from '../../components/StatusBadge';
import AdminInbox from '../../components/AdminInbox';
import { formatDateTime, formatMoney } from '../../utils/format';
import { notifySuccess, notifyError } from '../../utils/notify';
import { confirmDialog } from '../../utils/confirm';
import StatCard from './StatCard';

const EMPTY_STATS = { activeWorksCount: 0, appointmentsTodayCount: 0, registeredClientsCount: 0, estimatedRevenue: 0, upcomingAppointments: [] };

const QUICK_LINKS = [
  { to: '/appointments', icon: PlusCircle, color: 'var(--accent-cyan)', title: 'Nuevo Turno', text: 'Agendar visita técnica' },
  { to: '/finances', icon: DollarSign, color: 'var(--success)', title: 'Caja y Finanzas', text: 'Ver ingresos y gastos' },
  { to: '/works', icon: Wrench, color: 'var(--accent-blue)', title: 'Órdenes de Trabajo', text: 'Ver reparaciones activas' },
  { to: '/catalog', icon: Package, color: 'var(--warning)', title: 'Repuestos / Catálogo', text: 'Ver stock disponible' }
];

const AdminDashboard = () => {
  const { user } = useContext(AuthContext);
  const [stats, setStats] = useState(null);

  const loadStats = useCallback(() => api.get('/dashboard/stats')
    .then(({ data }) => setStats(data))
    .catch(err => {
      notifyError(getErrorMessage(err, 'No se pudieron cargar las estadísticas'));
      setStats(s => s || EMPTY_STATS);
    }), []);

  useEffect(() => { loadStats(); }, [loadStats]);

  const handleDelete = async (id) => {
    const ok = await confirmDialog({ title: 'Eliminar turno', message: 'Se borrará el turno junto con su orden de trabajo, fotos y reseña. Esta acción no se puede deshacer.', confirmText: 'Eliminar', danger: true });
    if (!ok) return;
    try {
      await api.delete(`/appointments/${id}`);
      notifySuccess('Turno eliminado correctamente.');
      loadStats();
    } catch (err) {
      notifyError(getErrorMessage(err, 'Error al eliminar el turno.'));
    }
  };

  if (!stats) return <div className="loading-state">Cargando estadísticas...</div>;

  return (
    <div className="page-fade">
      <div className="page-header mb-lg">
        <div>
          <h1>Bienvenido, {user?.name}</h1>
          <p>Panel ejecutivo y resumen general de operaciones - Refricop.</p>
        </div>
      </div>

      <div className="card-grid mb-lg" style={{ gap: 24 }}>
        <StatCard title="Órdenes Activas" value={stats.activeWorksCount} icon={<Wrench size={26} />} color="var(--accent-blue)" to="/works" />
        <StatCard title="Turnos Hoy" value={stats.appointmentsTodayCount} icon={<Calendar size={26} />} color="var(--accent-cyan)" to="/appointments" />
        <StatCard title="Clientes Registrados" value={stats.registeredClientsCount} icon={<Users size={26} />} color="var(--success)" to="/clients" />
        <StatCard title="Facturado este mes" value={formatMoney(stats.estimatedRevenue)} icon={<DollarSign size={26} />} color="var(--warning)" to="/finances" />
      </div>

      <div className="mb-lg">
        <h2 className="section-title">Accesos Rápidos</h2>
        <div className="card-grid">
          {QUICK_LINKS.map(link => {
            const Icon = link.icon;
            return (
              <Link key={link.to} to={link.to} className="glass-panel action-card hover-lift">
                <Icon color={link.color} size={20} />
                <div><strong>{link.title}</strong><span>{link.text}</span></div>
              </Link>
            );
          })}
        </div>
      </div>

      <div className="glass-panel animate-fade-in">
        <div className="row-between" style={{ marginBottom: 20 }}>
          <h2 className="panel-title" style={{ margin: 0 }}><Activity color="var(--accent-cyan)" size={20} /> Próximos Turnos Agendados</h2>
          <span className="counter-pill">Total: {stats.upcomingAppointments.length}</span>
        </div>
        <div className="table-container">
          <table>
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Cliente</th>
                <th>Síntomas / Detalle del Trabajo</th>
                <th>Técnico Asignado</th>
                <th>Estado</th>
                <th style={{ textAlign: 'right' }}>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {stats.upcomingAppointments.map(appt => (
                <tr key={appt.id}>
                  <td style={{ fontWeight: 500 }}>{formatDateTime(appt.date)}</td>
                  <td>
                    <div style={{ fontWeight: 'bold' }}>{appt.clientNameStr || appt.Client?.name || 'Cliente sin nombre'}</div>
                    <span className="muted-text">📞 {appt.clientPhoneStr || appt.Client?.phone || 'Sin tel'}</span>
                  </td>
                  <td>{appt.notes || 'Revisión técnica general'}</td>
                  <td style={{ color: 'var(--accent-blue)', fontWeight: 500 }}>{appt.User?.name || 'Sin asignar'}</td>
                  <td><StatusBadge status={appt.status} /></td>
                  <td style={{ textAlign: 'right' }}>
                    <button type="button" className="icon-action danger" onClick={() => handleDelete(appt.id)} title="Eliminar turno" aria-label="Eliminar turno">
                      <Trash2 size={18} />
                    </button>
                  </td>
                </tr>
              ))}
              {stats.upcomingAppointments.length === 0 && (
                <tr><td colSpan="6" className="empty-state">No hay próximos turnos agendados en la agenda.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <AdminInbox />
    </div>
  );
};

export default AdminDashboard;
