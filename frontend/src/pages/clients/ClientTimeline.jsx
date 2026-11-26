import React from 'react';
import { Trash2 } from 'lucide-react';
import StatusBadge from '../../components/StatusBadge';
import { formatDateTimeLong, formatMoney } from '../../utils/format';

// Historial de visitas y trabajos de un cliente (del más reciente al más viejo)
const ClientTimeline = ({ appointments = [], onDeleteAppointment }) => {
  if (appointments.length === 0) {
    return <p className="empty-state" style={{ fontStyle: 'italic' }}>Este cliente no registra visitas ni turnos aún.</p>;
  }

  return (
    <div className="timeline">
      {appointments.map(appt => (
        <div key={appt.id} className="timeline-item">
          <span className={`timeline-dot ${appt.status === 'Completado' ? 'done' : ''}`} />
          <div className="subpanel">
            <div className="row-between" style={{ marginBottom: 6 }}>
              <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--accent-cyan)' }}>{formatDateTimeLong(appt.date)}</span>
              <span className="row">
                <StatusBadge status={appt.status} />
                {onDeleteAppointment && (
                  <button type="button" className="icon-action danger" onClick={() => onDeleteAppointment(appt.id)} title="Eliminar turno" aria-label="Eliminar turno">
                    <Trash2 size={14} />
                  </button>
                )}
              </span>
            </div>
            <p className="muted-text"><strong>Problema reportado:</strong> {appt.notes}</p>

            {appt.RepairWork ? (
              <div className="timeline-work">
                <div className="row-between" style={{ fontSize: '0.8rem', fontWeight: 'bold' }}>
                  <span>{appt.RepairWork.equipmentType} ({appt.RepairWork.equipmentBrand})</span>
                  <span className="money">{formatMoney(appt.RepairWork.totalCost)}</span>
                </div>
                <p className="muted-text" style={{ marginTop: 4, fontSize: '0.75rem' }}>
                  <strong>Diagnóstico:</strong> {appt.RepairWork.diagnosis || 'Ninguno'}
                </p>
                <div style={{ marginTop: 6 }}><StatusBadge status={appt.RepairWork.status} prefix="Orden: " /></div>
              </div>
            ) : (
              <span className="muted-text" style={{ display: 'block', fontStyle: 'italic', marginTop: 4, fontSize: '0.75rem' }}>
                Aún sin orden de trabajo generada.
              </span>
            )}
          </div>
        </div>
      ))}
    </div>
  );
};

export default ClientTimeline;
