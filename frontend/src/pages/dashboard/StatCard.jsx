import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';

// KPI del panel. `color` es una variable CSS (ej: var(--accent-blue)).
const StatCard = ({ title, value, icon, color, to }) => {
  const content = (
    <>
      <div className="stat-card-icon">{icon}</div>
      <div className="grow">
        <h3>{title}</h3>
        <p className="stat-value">{value}</p>
      </div>
      {to && <ArrowUpRight size={18} className="stat-card-arrow" />}
    </>
  );
  const style = { '--kpi-color': color };

  return to ? (
    <Link to={to} className="glass-panel animate-fade-in stat-card stat-card-link" style={style}>{content}</Link>
  ) : (
    <div className="glass-panel animate-fade-in stat-card" style={style}>{content}</div>
  );
};

export default StatCard;
