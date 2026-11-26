import React from 'react';
import { EQUIPMENT_TYPES } from '../../config/equipment';

const EquipmentTypeSelect = ({ value, onChange }) => (
  <select className="input-field" value={value} onChange={e => onChange(e.target.value)} required>
    {EQUIPMENT_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
  </select>
);

export default EquipmentTypeSelect;
