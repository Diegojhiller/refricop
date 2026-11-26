import React from 'react';

// Marca, modelo y frigorías de un aire acondicionado.
// `set(campo)` devuelve el manejador de cambio de ese campo.
const EquipmentFields = ({ form, set }) => (
  <div className="form-grid-sm subpanel">
    <div className="input-group">
      <label>Marca del Aire</label>
      <input type="text" placeholder="Ej: BGH" className="input-field" value={form.equipmentBrand} onChange={set('equipmentBrand')} />
    </div>
    <div className="input-group">
      <label>Modelo</label>
      <input type="text" placeholder="Ej: Ventana 3000" className="input-field" value={form.equipmentModel} onChange={set('equipmentModel')} />
    </div>
    <div className="input-group">
      <label>Frigorías</label>
      <input type="text" placeholder="Ej: 3000" className="input-field" value={form.equipmentFrigocalories} onChange={set('equipmentFrigocalories')} />
    </div>
  </div>
);

export default EquipmentFields;
