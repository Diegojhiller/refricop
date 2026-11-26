import React, { useState } from 'react';
import { Target, Edit3 } from 'lucide-react';
import api, { getErrorMessage } from '../../api/axios';
import { notifySuccess, notifyError } from '../../utils/notify';
import { formatMoney } from '../../utils/format';

// Meta de facturación mensual (se guarda en la base)
export const GoalEditor = ({ goal, onSaved }) => {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState('');

  const handleSave = async (e) => {
    e.preventDefault();
    const val = parseFloat(value);
    if (!(val > 0)) return notifyError('Ingresá una meta mayor a 0');
    try {
      await api.put('/settings/monthly-goal', { value: val });
      setEditing(false);
      notifySuccess('Meta mensual actualizada');
      onSaved(val);
    } catch (err) {
      notifyError(getErrorMessage(err, 'No se pudo guardar la meta'));
    }
  };

  return (
    <div className="glass-panel row" style={{ padding: '12px 20px', gap: 12, minWidth: 240, flexWrap: 'nowrap' }}>
      <Target color="var(--accent-cyan)" size={20} />
      <div className="grow">
        <span className="muted-text" style={{ display: 'block', fontSize: '0.8rem' }}>Meta de Facturación</span>
        {editing ? (
          <form onSubmit={handleSave} className="row" style={{ marginTop: 4, flexWrap: 'nowrap' }}>
            <input type="number" min="1" className="input-field" aria-label="Meta mensual" style={{ padding: '4px 8px', fontSize: '0.85rem', width: 120 }}
              value={value} onChange={e => setValue(e.target.value)} autoFocus />
            <button type="submit" className="btn-primary btn-sm">Fijar</button>
          </form>
        ) : (
          <div className="row" style={{ marginTop: 2 }}>
            <strong style={{ fontSize: '1.1rem' }}>{formatMoney(goal)}</strong>
            <button type="button" className="icon-action primary allow-busy" aria-label="Editar meta" onClick={() => { setValue(goal); setEditing(true); }}>
              <Edit3 size={14} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

// Barra de avance del mes contra la meta
export const GoalProgress = ({ income, goal }) => {
  const percent = Math.min(100, Math.round((income / goal) * 100));
  return (
    <div className="glass-panel stack-sm mb-md">
      <div className="row-between">
        <strong style={{ fontSize: '0.95rem' }}>Progreso de la Meta Mensual</strong>
        <strong style={{ color: 'var(--accent-cyan)' }}>{percent}% completado</strong>
      </div>
      <div className="goal-bar" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
        <div style={{ width: `${percent}%` }} />
      </div>
      <div className="row-between muted-text" style={{ fontSize: '0.8rem' }}>
        <span>Facturado: {formatMoney(income)}</span>
        <span>Objetivo: {formatMoney(goal)}</span>
      </div>
    </div>
  );
};
