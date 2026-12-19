import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, TrendingUp } from 'lucide-react';
import { formatMoney } from '../../utils/format';

const monthLabel = (key) => {
  const [year, month] = key.split('-').map(Number);
  return new Intl.DateTimeFormat('es-AR', { month: 'short' })
    .format(new Date(year, month - 1, 15))
    .replace(/\.$/, '');
};

const RevenueTrend = ({ months }) => {
  const highestIncome = Math.max(0, ...months.map(item => Number(item.income) || 0));
  const hasRevenue = highestIncome > 0;

  return (
    <section className="glass-panel admin-revenue-trend mb-lg" aria-labelledby="admin-revenue-trend-title">
      <div className="row-between admin-section-heading">
        <div>
          <h2 id="admin-revenue-trend-title" className="panel-title">
            <TrendingUp color="var(--accent-cyan)" size={20} /> Ingresos por mes
          </h2>
          <p className="muted-text">Últimos seis meses; el actual es parcial.</p>
        </div>
        <Link to="/finances" className="admin-text-link">Ver finanzas <ArrowRight size={15} /></Link>
      </div>

      {hasRevenue ? (
        <div className="admin-revenue-trend-list" role="list" aria-label="Ingresos de los últimos seis meses">
          {months.map(item => {
            const income = Number(item.income) || 0;
            const width = highestIncome ? Math.round((income / highestIncome) * 100) : 0;
            const label = monthLabel(item.month);

            return (
              <div
                key={item.month}
                className="admin-revenue-trend-row"
                role="listitem"
                aria-label={`${label}: ${formatMoney(income)}${item.isCurrentMonth ? ', mes actual parcial' : ''}`}
              >
                <span className="admin-revenue-month">
                  {label}
                  {item.isCurrentMonth && <small>Actual</small>}
                </span>
                <div className="admin-revenue-track" aria-hidden="true">
                  <div className="admin-revenue-bar" style={{ width: `${width}%` }} />
                </div>
                <strong className="admin-revenue-amount">{formatMoney(income)}</strong>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="admin-dashboard-empty">
          <span>Aún no hay ingresos registrados en este período.</span>
        </div>
      )}
    </section>
  );
};

export default RevenueTrend;
