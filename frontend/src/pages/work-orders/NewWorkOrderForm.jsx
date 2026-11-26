import React, { useState } from 'react';
import api, { getErrorMessage } from '../../api/axios';
import { notifySuccess, notifyError } from '../../utils/notify';
import { equipmentTypeFromNotes } from '../../config/symptoms';
import { WORK_STATUSES, isAirType } from '../../config/equipment';
import { uploadWorkPhotos } from '../../utils/workPhotos';
import { formatDate } from '../../utils/format';
import EquipmentTypeSelect from '../../components/work/EquipmentTypeSelect';
import ItemPicker from '../../components/work/ItemPicker';
import { toItemsPayload } from '../../components/work/itemsPayload';
import PhotoPicker from '../../components/work/PhotoPicker';

// Datos del equipo precargados desde el turno elegido
const fromAppointment = (appt) => ({
  appointmentId: appt ? String(appt.id) : '',
  equipmentType: appt ? equipmentTypeFromNotes(appt.notes) : 'Aire Split',
  equipmentBrand: appt?.equipmentBrand || '',
  equipmentModel: appt?.equipmentModel || '',
  equipmentFrigocalories: appt?.equipmentFrigocalories || '',
  diagnosis: appt?.notes || ''
});

const NewWorkOrderForm = ({ appointments, catalogItems, initialAppointment, onSaved }) => {
  const [form, setForm] = useState(() => ({ ...fromAppointment(initialAppointment), status: 'En Progreso' }));
  const [items, setItems] = useState([]);
  const [files, setFiles] = useState([]);
  const set = (field) => (value) => setForm(f => ({ ...f, [field]: value?.target ? value.target.value : value }));

  const selectAppointment = (id) => {
    const appt = appointments.find(a => a.id === Number(id));
    setForm(f => ({ ...f, ...fromAppointment(appt), appointmentId: id, diagnosis: f.diagnosis || appt?.notes || '' }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.appointmentId) return notifyError('Selecciona un turno.');
    try {
      const { data: work } = await api.post('/works', {
        ...form,
        appointmentId: Number(form.appointmentId),
        items: toItemsPayload(items)
      });
      if (files.length > 0) await uploadWorkPhotos(work.id, files);
      notifySuccess('Orden de trabajo guardada con éxito.');
      onSaved();
    } catch (err) {
      notifyError(getErrorMessage(err, 'Error guardando la orden de trabajo.'));
    }
  };

  return (
    <form onSubmit={handleSubmit} className="glass-panel animate-fade-in stack appt-card mb-lg" style={{ '--status-color': 'var(--accent-cyan)' }}>
      <h3 style={{ fontSize: '1.25rem' }}>Generar Nueva Orden de Trabajo</h3>

      <div className="form-grid">
        <div className="input-group">
          <label>Turno Relacionado</label>
          <select className="input-field" value={form.appointmentId} onChange={e => selectAppointment(e.target.value)} required>
            <option value="">-- Elige un Turno --</option>
            {appointments.map(a => (
              <option key={a.id} value={a.id}>
                #{a.id} - {formatDate(a.date)} - {a.clientNameStr || a.Client?.name || 'Cliente'} ({a.notes})
              </option>
            ))}
          </select>
        </div>
        <div className="input-group">
          <label>Tipo de Equipo</label>
          <EquipmentTypeSelect value={form.equipmentType} onChange={set('equipmentType')} />
        </div>
        <div className="input-group">
          <label>Marca del Equipo</label>
          <input type="text" placeholder="Ej: LG, Carrier, Samsung" className="input-field" value={form.equipmentBrand} onChange={set('equipmentBrand')} required />
        </div>
        <div className="input-group">
          <label>Modelo</label>
          <input type="text" placeholder="Ej: Premium 3000" className="input-field" value={form.equipmentModel} onChange={set('equipmentModel')} />
        </div>
        {isAirType(form.equipmentType) && (
          <div className="input-group">
            <label>Frigorías</label>
            <input type="text" placeholder="Ej: 3000" className="input-field" value={form.equipmentFrigocalories} onChange={set('equipmentFrigocalories')} />
          </div>
        )}
        <div className="input-group">
          <label>Estado de Trabajo</label>
          <select className="input-field" value={form.status} onChange={set('status')}>
            {WORK_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
      </div>

      <div className="input-group">
        <label>Diagnóstico Inicial</label>
        <textarea placeholder="Escribe los detalles observados del equipo..." className="input-field" rows="2" value={form.diagnosis} onChange={set('diagnosis')} required />
      </div>

      <div className="form-divider">
        <ItemPicker catalogItems={catalogItems} items={items} onChange={setItems} label="Repuestos & Mano de Obra" />
      </div>

      <div className="form-divider row-between" style={{ alignItems: 'flex-end' }}>
        <PhotoPicker files={files} onChange={setFiles} label="Subir Evidencia Fotográfica (Antes/Después)" />
        <button type="submit" className="btn-primary">Guardar y Subir Orden</button>
      </div>
    </form>
  );
};

export default NewWorkOrderForm;
