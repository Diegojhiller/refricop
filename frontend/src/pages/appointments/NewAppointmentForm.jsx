import React, { useState } from 'react';
import api, { getErrorMessage } from '../../api/axios';
import { notifyError } from '../../utils/notify';
import { toLocalDateInput } from '../../utils/format';
import SymptomSelect from '../../components/SymptomSelect';
import { isAirConditioner } from '../../config/symptoms';
import EquipmentFields from './EquipmentFields';

const TIMES = ['09:00', '10:00', '11:00', '12:00', '14:00', '15:00', '16:00', '17:00', '18:00'];

// Próximos 14 días para el selector
const nextDays = () => Array.from({ length: 14 }, (_, i) => {
  const d = new Date();
  d.setDate(d.getDate() + i);
  return { value: toLocalDateInput(d), label: d.toLocaleDateString('es-AR', { weekday: 'long', month: 'short', day: 'numeric' }) };
});

const EMPTY = {
  day: '', time: '', technicianId: '',
  clientName: '', clientPhone: '', clientAddress: '',
  symptom: '', details: '',
  equipmentBrand: '', equipmentModel: '', equipmentFrigocalories: ''
};

// Carga interna de un turno (por ejemplo, cuando el cliente llama por teléfono)
const NewAppointmentForm = ({ clients, technicians, onClose, onSaved }) => {
  const [form, setForm] = useState(EMPTY);
  const [days] = useState(nextDays);
  // Cliente registrado elegido en el autocompletado (null = cliente nuevo)
  const [clientId, setClientId] = useState(null);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const set = (field) => (value) => setForm(f => ({ ...f, [field]: value?.target ? value.target.value : value }));

  const query = form.clientName.trim().toLowerCase();
  const suggestions = query.length > 1 ? clients.filter(c => c.name.toLowerCase().includes(query)) : [];

  const selectClient = (c) => {
    setForm(f => ({ ...f, clientName: c.name, clientPhone: c.phone, clientAddress: c.address }));
    setClientId(c.id);
    setShowSuggestions(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await api.post('/appointments', {
        clientName: form.clientName,
        clientPhone: form.clientPhone,
        clientAddress: form.clientAddress,
        clientId,
        notes: form.details ? `${form.symptom} - Detalle: ${form.details}` : form.symptom,
        date: new Date(`${form.day}T${form.time}`).toISOString(),
        technicianId: form.technicianId ? Number(form.technicianId) : null,
        equipmentBrand: form.equipmentBrand,
        equipmentModel: form.equipmentModel,
        equipmentFrigocalories: form.equipmentFrigocalories
      });
      onSaved();
    } catch (err) {
      notifyError(getErrorMessage(err, 'Error al agendar el turno'));
    }
  };

  return (
    <div className="glass-panel animate-fade-in appt-card mb-md" style={{ '--status-color': 'var(--accent-blue)', position: 'relative', zIndex: 10 }}>
      <h3 style={{ marginBottom: 16 }}>Agendar Nuevo Turno Rápidamente (Llamada)</h3>
      <form className="stack" style={{ gap: 12 }} onSubmit={handleSubmit}>
        <div className="form-grid" style={{ gap: 12 }}>
          <select className="input-field" value={form.day} onChange={set('day')} required aria-label="Día">
            <option value="">-- Elige un Día --</option>
            {days.map(d => <option key={d.value} value={d.value}>{d.label}</option>)}
          </select>
          <select className="input-field" value={form.time} onChange={set('time')} required aria-label="Hora">
            <option value="">-- Elige la Hora --</option>
            {TIMES.map(t => <option key={t} value={t}>{t} hs</option>)}
          </select>
          <select className="input-field" value={form.technicianId} onChange={set('technicianId')} aria-label="Técnico">
            <option value="">-- Asignar Técnico --</option>
            {technicians.map(t => <option key={t.id} value={t.id}>🛠️ {t.name}</option>)}
          </select>
        </div>

        <div className="form-grid" style={{ gap: 12 }}>
          <div className="autocomplete">
            <input
              type="text"
              placeholder="Escribe el nombre del cliente..."
              className="input-field"
              value={form.clientName}
              onChange={e => { set('clientName')(e); setClientId(null); setShowSuggestions(true); }}
              onFocus={() => setShowSuggestions(true)}
              onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
              required
              aria-label="Nombre del cliente"
            />
            {showSuggestions && suggestions.length > 0 && (
              <div className="autocomplete-list" role="listbox">
                {suggestions.map(c => (
                  <button type="button" key={c.id} className="allow-busy" role="option" aria-selected={clientId === c.id} onClick={() => selectClient(c)}>
                    👥 {c.name} - 📞 {c.phone} ({c.address})
                  </button>
                ))}
              </div>
            )}
          </div>
          <input type="text" placeholder="Celular" className="input-field" value={form.clientPhone} onChange={set('clientPhone')} required aria-label="Celular" />
        </div>

        <input type="text" placeholder="Domicilio / Localidad" className="input-field" value={form.clientAddress} onChange={set('clientAddress')} required aria-label="Domicilio" />

        <div className="form-grid" style={{ gap: 12 }}>
          <SymptomSelect value={form.symptom} onChange={set('symptom')} required />
          <input type="text" placeholder="Detalles de la falla (Opcional)" className="input-field" value={form.details} onChange={set('details')} aria-label="Detalles" />
        </div>

        {isAirConditioner(form.symptom) && <EquipmentFields form={form} set={set} />}

        <div className="form-actions">
          <button type="submit" className="btn-primary">Guardar Turno en Agenda</button>
          <button type="button" className="btn-secondary" onClick={onClose}>Cancelar</button>
        </div>
      </form>
    </div>
  );
};

export default NewAppointmentForm;
