import React, { useState } from 'react';
import { Download } from 'lucide-react';
import api, { getErrorMessage } from '../../api/axios';
import { notifySuccess, notifyError } from '../../utils/notify';
import { formatMoney } from '../../utils/format';
import { photoUrl } from '../../utils/workPhotos';
import { WORK_STATUSES } from '../../config/equipment';
import WorkItemsEditor from '../../components/work/WorkItemsEditor';

const STEPS = [
  { status: 'En Progreso', color: 'var(--accent-blue)' },
  { status: 'Esperando Repuestos', color: 'var(--accent-cyan)' },
  { status: 'Finalizado', color: 'var(--success)' }
];

// Barra de 3 pasos del estado de la orden
const WorkProgress = ({ status }) => {
  const current = Math.max(0, STEPS.findIndex(s => s.status === status));
  return (
    <div className="progress-steps">
      <div className="row-between">
        <span className="muted-text">Progreso del Servicio</span>
        <strong style={{ fontSize: '0.8rem', color: STEPS[current].color }}>{status}</strong>
      </div>
      <div className="progress-track">
        <div className="progress-fill" style={{ width: `${current * 40}%` }} />
        {STEPS.map((step, i) => (
          <div key={step.status} className={`progress-step ${i <= current ? 'done' : ''}`} style={{ '--step-color': step.color }}>
            <div className="progress-dot">{i + 1}</div>
            {step.status}
          </div>
        ))}
      </div>
    </div>
  );
};

const WorkDetailModal = ({ work, catalogItems, isAdmin, onClose, onChanged, onDownloadPDF }) => {
  const [current, setCurrent] = useState(work);
  const [form, setForm] = useState({
    status: work.status,
    totalCost: work.totalCost,
    equipmentBrand: work.equipmentBrand || '',
    equipmentModel: work.equipmentModel || '',
    equipmentFrigocalories: work.equipmentFrigocalories || '',
    diagnosis: work.diagnosis || ''
  });
  const set = (field) => (e) => setForm(f => ({ ...f, [field]: e.target.value }));
  const appt = current.Appointment;

  const handleSave = async () => {
    try {
      const { totalCost, ...rest } = form;
      const { data } = await api.put(`/works/${current.id}`, {
        ...rest,
        ...(isAdmin ? { totalCost: parseFloat(totalCost) || 0 } : {})
      });
      setCurrent(c => ({ ...c, ...data }));
      onChanged();
      notifySuccess('Orden de trabajo actualizada con éxito.');
    } catch (err) {
      notifyError(getErrorMessage(err, 'Error al actualizar la orden de trabajo.'));
    }
  };

  return (
    <div className="modal-backdrop">
      <div className="glass-panel animate-fade-in modal-card modal-md">
        <div className="row-between modal-title" style={{ marginBottom: 20 }}>
          <h3 style={{ fontSize: '1.4rem' }}>Detalle de Orden de Trabajo #{current.id}</h3>
          <button type="button" className="btn-secondary allow-busy" onClick={onClose} style={{ padding: '6px 12px' }}>Cerrar</button>
        </div>

        <div className="form-grid mb-md">
          <div>
            <p className="muted-text">Cliente (Turno #{appt?.id || 'Sin Turno'})</p>
            <strong style={{ fontSize: '1.05rem' }}>{appt?.clientNameStr || appt?.Client?.name || 'Consumidor Final'}</strong>
            <p style={{ fontSize: '0.9rem', marginTop: 4 }}>📞 {appt?.clientPhoneStr || appt?.Client?.phone || 'Sin teléfono'}</p>
            <p style={{ fontSize: '0.9rem' }}>📍 {appt?.clientAddressStr || appt?.Client?.address || 'Sin dirección'}</p>
          </div>
          <div>
            <p className="muted-text">Equipo & Diagnóstico</p>
            <strong>{current.equipmentType} - {current.equipmentBrand}</strong>
            {(current.equipmentModel || current.equipmentFrigocalories) && (
              <div style={{ fontSize: '0.85rem', color: 'var(--accent-cyan)', marginTop: 4 }}>
                {current.equipmentModel && <span>Modelo: <strong>{current.equipmentModel}</strong> </span>}
                {current.equipmentFrigocalories && <span>Frigorías: <strong>{current.equipmentFrigocalories} frig.</strong></span>}
              </div>
            )}
            <p className="muted-text" style={{ marginTop: 6, fontStyle: 'italic' }}>&quot;{current.diagnosis || 'Sin diagnóstico registrado.'}&quot;</p>
          </div>
        </div>

        <WorkProgress status={current.status} />

        <WorkItemsEditor
          work={current}
          catalogItems={catalogItems}
          isAdmin={isAdmin}
          onSaved={(changes) => {
            setCurrent(c => ({ ...c, ...changes }));
            if (changes.totalCost !== undefined) setForm(f => ({ ...f, totalCost: changes.totalCost }));
            onChanged({ refreshCatalog: Boolean(changes.RepairItems) });
          }}
        />

        {current.RepairPhotos?.length > 0 && (
          <div className="mb-md">
            <h4 className="subsection-title">Evidencias Fotográficas</h4>
            <div className="photo-thumbs">
              {current.RepairPhotos.map((photo, idx) => (
                <a key={photo.id ?? idx} href={photoUrl(photo.url)} target="_blank" rel="noopener noreferrer">
                  <img src={photoUrl(photo.url)} alt={`Evidencia ${idx + 1}`} />
                </a>
              ))}
            </div>
          </div>
        )}

        <div className="form-divider mb-md">
          <h4 className="subsection-title">Ficha Técnica del Equipo e Informe</h4>
          <div className="form-grid-sm" style={{ marginBottom: 12 }}>
            <div className="input-group">
              <label>Marca</label>
              <input type="text" className="input-field" value={form.equipmentBrand} onChange={set('equipmentBrand')} />
            </div>
            <div className="input-group">
              <label>Modelo</label>
              <input type="text" className="input-field" value={form.equipmentModel} onChange={set('equipmentModel')} />
            </div>
            <div className="input-group">
              <label>Frigorías</label>
              <input type="text" className="input-field" value={form.equipmentFrigocalories} onChange={set('equipmentFrigocalories')} />
            </div>
          </div>
          <div className="input-group">
            <label>Diagnóstico / Informe del Técnico</label>
            <textarea className="input-field" rows="2" value={form.diagnosis} onChange={set('diagnosis')} />
          </div>
        </div>

        <div className="form-grid form-divider mb-md">
          <div className="input-group">
            <label>{isAdmin ? 'Costo total ($) — ajuste manual' : 'Costo total'}</label>
            {isAdmin ? (
              <input type="number" min="0" className="input-field" value={form.totalCost} onChange={set('totalCost')} />
            ) : (
              <strong className="money" style={{ fontSize: '1.2rem', padding: '10px 0' }}>{formatMoney(form.totalCost)}</strong>
            )}
          </div>
          <div className="input-group">
            <label>Modificar Estado</label>
            <select className="input-field" value={form.status} onChange={set('status')}>
              {WORK_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
        </div>

        <div className="form-actions">
          <button type="button" className="btn-primary" onClick={handleSave} style={{ flex: 2 }}>Guardar Modificaciones</button>
          <button type="button" className="btn-secondary row grow" style={{ justifyContent: 'center' }} onClick={() => onDownloadPDF(current)}>
            <Download size={18} /> Descargar PDF
          </button>
        </div>
      </div>
    </div>
  );
};

export default WorkDetailModal;
