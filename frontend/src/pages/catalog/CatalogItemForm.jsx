import React, { useState } from 'react';
import api, { getErrorMessage } from '../../api/axios';
import { notifySuccess, notifyError } from '../../utils/notify';
import { CATALOG_CATEGORIES } from '../../config/equipment';

const EMPTY = { name: '', category: 'General', defaultPrice: '', description: '', stock: 0 };

// Alta y edición de un ítem del catálogo (solo Admin). Con `item` edita; sin `item` crea.
const CatalogItemForm = ({ item, onCancel, onSaved }) => {
  const [form, setForm] = useState(() => (item
    ? { name: item.name, category: item.category, defaultPrice: item.defaultPrice, description: item.description || '', stock: item.stock }
    : EMPTY));
  const set = (field) => (e) => setForm(f => ({ ...f, [field]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    const payload = { ...form, defaultPrice: Number(form.defaultPrice), stock: Number(form.stock) || 0 };
    try {
      const { data } = item ? await api.put(`/catalog/${item.id}`, payload) : await api.post('/catalog', payload);
      notifySuccess(item ? 'Ítem actualizado' : 'Ítem agregado al catálogo');
      onSaved(data);
    } catch (err) {
      notifyError(getErrorMessage(err, item ? 'No se pudo actualizar el ítem' : 'Error creando ítem'));
    }
  };

  return (
    <form className="stack" style={{ gap: 12 }} onSubmit={handleSubmit}>
      <div className="form-grid" style={{ gap: 12 }}>
        <div className="input-group">
          <label>Nombre</label>
          <input type="text" placeholder="Ej: Cambio de capacitor" className="input-field" value={form.name} onChange={set('name')} required minLength={2} />
        </div>
        <div className="input-group">
          <label>Categoría</label>
          <select className="input-field" value={form.category} onChange={set('category')}>
            {CATALOG_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div className="input-group">
          <label>Precio ($)</label>
          <input type="number" min="0" step="0.01" className="input-field" aria-label="Precio ($)" value={form.defaultPrice} onChange={set('defaultPrice')} required />
        </div>
        {form.category !== 'General' && (
          <div className="input-group">
            <label>Stock (unidades)</label>
            <input type="number" min="0" step="1" className="input-field" aria-label="Stock (unidades)" value={form.stock} onChange={set('stock')} />
          </div>
        )}
      </div>
      <div className="input-group">
        <label>Descripción</label>
        <textarea placeholder="Descripción del trabajo o repuesto..." className="input-field" rows="2" value={form.description} onChange={set('description')} />
      </div>
      <div className="form-actions">
        <button type="submit" className="btn-primary">{item ? 'Guardar cambios' : 'Guardar en el catálogo'}</button>
        <button type="button" className="btn-secondary allow-busy" onClick={onCancel}>Cancelar</button>
      </div>
    </form>
  );
};

export default CatalogItemForm;
