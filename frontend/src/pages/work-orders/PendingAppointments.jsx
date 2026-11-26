import React, { useState } from 'react';
import { CalendarDays, ChevronDown, ChevronUp, Plus } from 'lucide-react';
import { formatDate } from '../../utils/format';

// Turnos activos que todavía no tienen orden de trabajo
const PendingAppointments = ({ appointments, onCreate }) => {
  const [open, setOpen] = useState(true);
  if (appointments.length === 0) return null;

  return (
    <div className="glass-panel animate-fade-in mb-md" style={{ padding: 16 }}>
      <button type="button" className="row-between allow-busy" onClick={() => setOpen(!open)} aria-expanded={open}
        style={{ width: '100%', background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', fontFamily: 'inherit' }}>
        <span className="row">
          <CalendarDays size={18} color="var(--accent-cyan)" />
          <strong style={{ fontSize: '1.1rem' }}>Turnos pendientes de generar Orden ({appointments.length})</strong>
        </span>
        {open ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
      </button>

      {open && (
        <div style={{ marginTop: 16, display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 12 }}>
          {appointments.map(appt => (
            <div key={appt.id} className="subpanel stack-sm" style={{ justifyContent: 'space-between' }}>
              <div>
                <div className="row-between" style={{ fontSize: '0.8rem', color: 'var(--accent-cyan)' }}>
                  <span>Turno #{appt.id}</span>
                  <span>{formatDate(appt.date)}</span>
                </div>
                <strong style={{ display: 'block', marginTop: 4 }}>{appt.clientNameStr || appt.Client?.name || 'Cliente'}</strong>
                <div className="muted-text" style={{ marginTop: 4, fontStyle: 'italic' }}>&quot;{appt.notes || 'Revisión técnica'}&quot;</div>
                <div className="muted-text" style={{ marginTop: 6 }}>📍 {appt.clientAddressStr || appt.Client?.address || 'Sin domicilio'}</div>
                {appt.equipmentBrand && (
                  <div style={{ fontSize: '0.75rem', color: 'var(--accent-blue)', marginTop: 4 }}>
                    🔌 {appt.equipmentBrand} {appt.equipmentModel && `(${appt.equipmentModel})`}
                  </div>
                )}
              </div>
              <button type="button" className="btn-primary btn-sm" style={{ justifyContent: 'center' }} onClick={() => onCreate(appt)}>
                <Plus size={14} /> Generar Orden
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default PendingAppointments;
