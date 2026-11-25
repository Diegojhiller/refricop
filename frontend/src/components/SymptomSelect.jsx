import React from 'react';
import { SYMPTOM_GROUPS, OTHER_SYMPTOM } from '../config/symptoms';

// Selector de síntoma común a todos los formularios de turnos
const SymptomSelect = ({ value, onChange, placeholder = '-- Seleccioná la falla principal --', required = false, includeOther = true, style }) => (
  <select className="input-field" value={value} onChange={e => onChange(e.target.value)} required={required} style={style}>
    <option value="">{placeholder}</option>
    {SYMPTOM_GROUPS.map(group => (
      <optgroup key={group.label} label={group.label}>
        {group.options.map(o => <option key={o} value={o}>{o}</option>)}
      </optgroup>
    ))}
    {includeOther && <option value={OTHER_SYMPTOM}>Otro problema (contalo en los detalles)</option>}
  </select>
);

export default SymptomSelect;
