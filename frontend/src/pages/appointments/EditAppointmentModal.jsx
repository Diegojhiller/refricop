import React, { useState } from 'react';
import api, { getErrorMessage } from '../../api/axios';
import { notifyError } from '../../utils/notify';
import SymptomSelect from '../../components/SymptomSelect';
import { isAirConditioner } from '../../config/symptoms';
import EquipmentFields from './EquipmentFields';

const STATUSES = ['Solicitado', 'Confirmado', 'En Curso', 'Completado', 'Cancelado'];

// Valor para <input type="datetime-local"> en hora local
const toDatetimeLocal = (value) => {
  if (!value) return '';
  const d = new Date(value);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

const EditAppointmentModal = ({ appointment: a, technicians, isAdmin, onClose, onSaved }) => {
  const [form, setForm] = useState({
    clientName: a.clientNameStr || a.Client?.name || '',
    clientPhone: a.clientPhoneStr || a.Client?.phone || '',
    clientAddress: a.clientAddressStr || a.Client?.address || '',
    date: toDatetimeLocal(a.date),
    notes: a.notes || '',
    technicianId: a.technicianId || '',
    status: a.status || 'Solicitado',
    equipmentBrand: a.equipmentBrand || '',
    equipmentModel: a.equipmentModel || '',
    equipmentFrigocalories: a.equipmentFrigocalories || ''
  });
  const set = (field) => (value) => setForm(f => ({ ...f, [field]: value?.target ? value.target.value : value }));
  const showEquipment = isAirConditioner(form.notes) || form.equipmentBrand || form.equipmentModel || form.equipmentFrigocalories;

  const handleSubmit = async (e) => {
    e.preventDefault();
    // El técnico solo puede modificar estado, notas y datos del equipo
    const payload = {
      notes: form.notes,
      status: form.status,
      equipmentBrand: form.equipmentBrand,
      equipmentModel: form.equipmentModel,
      equipmentFrigocalories: form.equipmentFrigocalories
    };
    if (isAdmin) {
      Object.assign(payload, {
        clientName: form.clientName,
        clientPhone: form.clientPhone,
        clientAddress: form.clientAddress,
        date: new Date(form.date).toISOString(),
        technicianId: form.technicianId ? Number(form.technicianId) : null
      });
    }
    try {
      await api.put(`/appointments/${a.id}`, payload);
      onSaved();
    } catch (err) {
      notifyError(getErrorMessage(err, 'Error al actualizar el turno'));
    }
  };

  return (
    <div className="modal-backdrop">
      <div className="glass-panel animate-fade-in modal-card" style={{ maxWidth: 500 }}>
        <h3 style={{ marginBottom: 16 }}>Editar Turno #{a.id}</h3>
        <form onSubmit={handleSubmit} className="stack" style={{ gap: 12 }}>
          <div className="input-group">
            <label>Nombre del Cliente</label>
            <input type="text" className="input-field" value={form.clientName} onChange={set('clientName')} required disabled={!isAdmin} />
          </div>
          <div className="input-group">
            <label>Celular</label>
            <input type="text" className="input-field" value={form.clientPhone} onChange={set('clientPhone')} required disabled={!isAdmin} />
          </div>
          <div className="input-group">
            <label>Domicilio</label>
            <input type="text" className="input-field" value={form.clientAddress} onChange={set('clientAddress')} required disabled={!isAdmin} />
          </div>
          <div className="input-group">
            <label>Fecha y Hora</label>
            <input type="datetime-local" className="input-field" value={form.date} onChange={set('date')} required disabled={!isAdmin} />
          </div>
          <div className="input-group">
            <label>Autocompletar Síntoma Común (Opcional)</label>
            <SymptomSelect value="" onChange={v => { if (v) set('notes')(v); }} placeholder="-- Elegí uno para reemplazar las notas --" includeOther={false} />
          </div>
          <div className="input-group">
            <label>Notas / Síntoma Completo</label>
            <input type="text" className="input-field" value={form.notes} onChange={set('notes')} />
          </div>

          {showEquipment && <EquipmentFields form={form} set={set} />}

          <div className="input-group">
            <label>Técnico Asignado</label>
            <select className="input-field" value={form.technicianId} onChange={set('technicianId')} disabled={!isAdmin}>
              <option value="">-- Sin asignar --</option>
              {technicians.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </div>
          <div className="input-group">
            <label>Estado del Turno</label>
            <select className="input-field" value={form.status} onChange={set('status')}>
              {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>

          <div className="form-actions">
            <button type="submit" className="btn-primary">Guardar Cambios</button>
            <button type="button" className="btn-secondary grow" onClick={onClose}>Cancelar</button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default EditAppointmentModal;
