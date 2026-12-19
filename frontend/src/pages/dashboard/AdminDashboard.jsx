import React, { useCallback, useContext, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock3,
  DollarSign,
  MessageSquare,
  Package,
  PackagePlus,
  PlusCircle,
  RefreshCw,
  Users,
  Wrench
} from 'lucide-react';
import { AuthContext } from '../../context/authContextValue';
import api, { getErrorMessage } from '../../api/axios';
import { DEFAULT_MONTHLY_GOAL } from '../../config/finance';
import StatusBadge from '../../components/StatusBadge';
import AdminInbox from '../../components/AdminInbox';
import { formatDateTime, formatMoney } from '../../utils/format';
import { GoalProgress } from '../finances/MonthlyGoal';
import RevenueTrend from './RevenueTrend';
import StatCard from './StatCard';

const QUICK_LINKS = [
  { to: '/appointments?new=1', icon: PlusCircle, color: 'var(--accent-cyan)', title: 'Agendar turno', text: 'Programar una visita técnica' },
  { to: '/finances', icon: DollarSign, color: 'var(--success)', title: 'Caja y finanzas', text: 'Consultar ingresos y gastos' },
  { to: '/works', icon: Wrench, color: 'var(--accent-blue)', title: 'Órdenes de trabajo', text: 'Revisar reparaciones activas' },
  { to: '/catalog', icon: Package, color: 'var(--warning)', title: 'Catálogo y stock', text: 'Gestionar repuestos' }
];

const AttentionItem = ({ count, icon: Icon, label, detail, to }) => (
  <Link className={`admin-attention-item${count ? ' has-items' : ''}`} to={to}>
    <span className="admin-attention-icon">{React.createElement(Icon, { size: 18 })}</span>
    <span className="admin-attention-copy">
      <strong>{label}</strong>
      <span>{detail}</span>
    </span>
    <span className="admin-attention-count">{count}</span>
    <ArrowRight size={16} className="admin-attention-arrow" />
  </Link>
);

const AdminDashboard = () => {
  const { user } = useContext(AuthContext);
  const [stats, setStats] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [updatedAt, setUpdatedAt] = useState(null);

  const loadStats = useCallback(async () => {
    setIsLoading(true);
    setLoadError('');
    try {
      const { data } = await api.get('/dashboard/stats');
      setStats(data);
      setUpdatedAt(new Date());
    } catch (err) {
      setLoadError(getErrorMessage(err, 'No se pudieron cargar las estadísticas.'));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => { loadStats(); }, [loadStats]);

  if (!stats) {
    return (
      <div className="glass-panel admin-dashboard-load-state" role={loadError ? 'alert' : 'status'}>
        {loadError ? (
          <>
            <AlertTriangle size={22} color="var(--danger)" />
            <p>{loadError}</p>
            <button type="button" className="btn-primary btn-sm" onClick={loadStats} disabled={isLoading}>
              <RefreshCw size={15} /> Reintentar
            </button>
          </>
        ) : <p>Cargando el resumen del negocio...</p>}
      </div>
    );
  }

  const attentionItems = [
    {
      count: stats.pendingAppointmentsCount,
      icon: Calendar,
      label: 'Turnos por confirmar',
      detail: 'Solicitudes que esperan respuesta',
      to: '/appointments?status=Solicitado'
    },
    {
      count: stats.unreadQueriesCount,
      icon: MessageSquare,
      label: 'Consultas sin leer',
      detail: 'Mensajes recibidos desde la web',
      to: '/dashboard#dashboard-queries'
    },
    {
      count: stats.pendingStockRequestsCount,
      icon: PackagePlus,
      label: 'Pedidos de stock',
      detail: 'Solicitudes pendientes del equipo',
      to: '/catalog#stock-requests'
    },
    {
      count: stats.lowStockCount,
      icon: Package,
      label: 'Repuestos con stock bajo',
      detail: 'Menos de 5 unidades disponibles',
      to: '/catalog?stock=low'
    }
  ];
  const attentionCount = attentionItems.filter(item => item.count > 0).length;

  return (
    <div className="page-fade admin-dashboard">
      <div className="page-header admin-dashboard-header">
        <div>
          <span className="eyebrow">Panel de control</span>
          <h1>Hola, {user?.name}</h1>
          <p>Resumen de hoy y asuntos que requieren tu atención.</p>
        </div>
        <div className="admin-dashboard-refresh">
          {updatedAt && <span className="muted-text">Actualizado {formatDateTime(updatedAt)}</span>}
          <button
            type="button"
            className="btn-secondary btn-sm allow-busy"
            onClick={loadStats}
            disabled={isLoading}
            aria-label="Actualizar resumen"
          >
            <RefreshCw size={15} className={isLoading ? 'admin-refresh-spinning' : ''} />
            {isLoading ? 'Actualizando' : 'Actualizar'}
          </button>
        </div>
      </div>

      {loadError && (
        <div className="admin-dashboard-refresh-error" role="alert">
          <span>{loadError} Se muestran los últimos datos cargados.</span>
          <button type="button" className="link-button" onClick={loadStats} disabled={isLoading}>Reintentar</button>
        </div>
      )}

      <div className="card-grid admin-dashboard-kpis mb-lg">
        <StatCard title="Órdenes activas" value={stats.activeWorksCount} icon={<Wrench size={24} />} color="var(--accent-blue)" to="/works" />
        <StatCard title="Turnos de hoy" value={stats.appointmentsTodayCount} icon={<Calendar size={24} />} color="var(--accent-cyan)" to="/appointments" />
        <StatCard title="Clientes registrados" value={stats.registeredClientsCount} icon={<Users size={24} />} color="var(--success)" to="/clients" />
        <StatCard title="Facturado este mes" value={formatMoney(stats.estimatedRevenue)} icon={<DollarSign size={24} />} color="var(--warning)" to="/finances" />
      </div>

      <GoalProgress income={stats.estimatedRevenue} goal={stats.monthlyGoal ?? DEFAULT_MONTHLY_GOAL} />
      <RevenueTrend months={stats.monthlyTrend} />

      <div className="admin-dashboard-overview mb-lg">
        <section className="glass-panel admin-dashboard-section" aria-labelledby="admin-agenda-title">
          <div className="row-between admin-section-heading">
            <div>
              <h2 id="admin-agenda-title" className="panel-title"><Clock3 color="var(--accent-cyan)" size={20} /> Próximos turnos</h2>
              <p className="muted-text">Las siguientes visitas agendadas.</p>
            </div>
            <Link to="/appointments" className="admin-text-link">Ver agenda <ArrowRight size={15} /></Link>
          </div>

          {stats.upcomingAppointments.length > 0 ? (
            <div className="admin-agenda-list">
              {stats.upcomingAppointments.map(appt => (
                <article key={appt.id} className="admin-agenda-item">
                  <div className="admin-agenda-time">{formatDateTime(appt.date)}</div>
                  <div className="admin-agenda-details">
                    <div className="row-between">
                      <strong>{appt.clientNameStr || appt.Client?.name || 'Cliente sin nombre'}</strong>
                      <StatusBadge status={appt.status} />
                    </div>
                    <p className="admin-agenda-notes">{appt.notes || 'Revisión técnica general'}</p>
                    <div className="admin-agenda-meta">
                      <span>{appt.User?.name || 'Sin técnico asignado'}</span>
                      {(appt.clientPhoneStr || appt.Client?.phone) && (
                        <a href={`tel:${appt.clientPhoneStr || appt.Client.phone}`}>
                          {appt.clientPhoneStr || appt.Client.phone}
                        </a>
                      )}
                    </div>
                  </div>
                  <Link
                    to={`/appointments?open=${appt.id}`}
                    className="admin-agenda-open"
                    aria-label={`Ver turno de ${appt.clientNameStr || appt.Client?.name || 'cliente'}`}
                  >
                    <ArrowRight size={18} />
                  </Link>
                </article>
              ))}
            </div>
          ) : (
            <div className="admin-dashboard-empty">
              <CheckCircle2 size={22} color="var(--success)" />
              <span>No hay próximos turnos pendientes.</span>
            </div>
          )}
        </section>

        <section className="glass-panel admin-dashboard-section" aria-labelledby="admin-attention-title">
          <div className="row-between admin-section-heading">
            <div>
              <h2 id="admin-attention-title" className="panel-title">
                <AlertTriangle color={attentionCount ? 'var(--warning)' : 'var(--success)'} size={20} />
                Requiere atención
              </h2>
              <p className="muted-text">
                {attentionCount
                  ? `${attentionCount} ${attentionCount === 1 ? 'categoría' : 'categorías'} con pendientes`
                  : 'Sin pendientes prioritarios'}
              </p>
            </div>
            <span className={`admin-attention-total${attentionCount ? ' active' : ''}`}>{attentionCount}</span>
          </div>

          <div className="admin-attention-list">
            {attentionItems.map(item => <AttentionItem key={item.label} {...item} />)}
          </div>
        </section>
      </div>

      <section className="mb-lg" aria-labelledby="admin-quick-links-title">
        <h2 id="admin-quick-links-title" className="section-title">Accesos rápidos</h2>
        <div className="card-grid admin-dashboard-quick-links">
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
      </section>

      <AdminInbox />
    </div>
  );
};

export default AdminDashboard;
