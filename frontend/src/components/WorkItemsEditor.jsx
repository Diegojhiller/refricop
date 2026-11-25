import React, { useState } from 'react';
import { Trash2, Plus, Camera } from 'lucide-react';
import api, { getErrorMessage } from '../api/axios';
import { notifyError, notifySuccess } from '../utils/notify';
import { formatMoney } from '../utils/format';

// Edición de repuestos/servicios de una orden ya creada.
// El servidor devuelve al stock lo que se quita, descuenta lo nuevo y recalcula el total.
const WorkItemsEditor = ({ work, catalogItems, isAdmin, onSaved }) => {
  const toRow = (it) => ({
    serviceCatalogId: it.serviceCatalogId,
    name: it.ServiceCatalog?.name || 'Ítem',
    quantity: it.quantity,
    priceApplied: parseFloat(it.priceApplied)
  });
  const [rows, setRows] = useState(() => (work.RepairItems || []).map(toRow));
  const [dirty, setDirty] = useState(false);
  const [addId, setAddId] = useState('');
  const [files, setFiles] = useState([]);

  const update = (next) => { setRows(next); setDirty(true); };

  const addRow = () => {
    const cat = catalogItems.find(c => c.id === Number(addId));
    if (!cat) return;
    const existing = rows.findIndex(r => r.serviceCatalogId === cat.id);
    if (existing >= 0) {
      update(rows.map((r, i) => (i === existing ? { ...r, quantity: r.quantity + 1 } : r)));
    } else {
      update([...rows, { serviceCatalogId: cat.id, name: cat.name, quantity: 1, priceApplied: parseFloat(cat.defaultPrice) }]);
    }
    setAddId('');
  };

  const save = async () => {
    try {
      const { data } = await api.put(`/works/${work.id}/items`, {
        items: rows.map(r => ({
          serviceCatalogId: r.serviceCatalogId,
          quantity: Number(r.quantity),
          ...(isAdmin ? { priceApplied: Number(r.priceApplied) } : {})
        }))
      });
      setRows(data.RepairItems.map(toRow));
      setDirty(false);
      notifySuccess('Ítems actualizados y stock ajustado');
      onSaved?.({ RepairItems: data.RepairItems, totalCost: data.totalCost });
    } catch (err) {
      notifyError(getErrorMessage(err, 'No se pudieron guardar los ítems'));
    }
  };

  const uploadPhotos = async () => {
    if (files.length === 0) return;
    const formData = new FormData();
    formData.append('repairWorkId', work.id);
    files.forEach(f => formData.append('photos', f));
    try {
      const { data } = await api.post('/works/photos', formData, { headers: { 'Content-Type': 'multipart/form-data' } });
      setFiles([]);
      notifySuccess('Fotos agregadas');
      onSaved?.({ RepairPhotos: [...(work.RepairPhotos || []), ...data.photos] });
    } catch (err) {
      notifyError(getErrorMessage(err, 'No se pudieron subir las fotos'));
    }
  };

  const total = rows.reduce((sum, r) => sum + Number(r.priceApplied) * Number(r.quantity || 0), 0);

  return (
    <div style={{ marginBottom: '24px', padding: '16px', borderRadius: '8px', border: '1px solid var(--panel-border)' }}>
      <h4 style={{ fontSize: '0.95rem', marginBottom: '10px', textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-secondary)' }}>
        Repuestos y servicios
      </h4>

      {rows.length === 0 && <p className="muted-text" style={{ marginBottom: 10 }}>Sin ítems cargados.</p>}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {rows.map((r, idx) => (
          <div key={r.serviceCatalogId} style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <span style={{ flex: '1 1 160px', fontSize: '0.9rem' }}>{r.name}</span>
            <input
              type="number" min="1" className="input-field" aria-label={`Cantidad de ${r.name}`}
              style={{ width: 70, padding: '6px 8px' }}
              value={r.quantity}
              onChange={e => update(rows.map((x, i) => (i === idx ? { ...x, quantity: e.target.value } : x)))}
            />
            {isAdmin ? (
              <input
                type="number" min="0" className="input-field" aria-label={`Precio unitario de ${r.name}`} title="Precio unitario (solo Admin)"
                style={{ width: 110, padding: '6px 8px' }}
                value={r.priceApplied}
                onChange={e => update(rows.map((x, i) => (i === idx ? { ...x, priceApplied: e.target.value } : x)))}
              />
            ) : (
              <span style={{ width: 110, textAlign: 'right', fontSize: '0.85rem' }} className="muted-text">{formatMoney(r.priceApplied)} c/u</span>
            )}
            <strong style={{ width: 100, textAlign: 'right', color: 'var(--success)' }}>{formatMoney(Number(r.priceApplied) * Number(r.quantity || 0))}</strong>
            <button type="button" className="btn-secondary allow-busy" style={{ padding: '6px 8px', color: 'var(--danger)' }}
              aria-label={`Quitar ${r.name}`} onClick={() => update(rows.filter((_, i) => i !== idx))}>
              <Trash2 size={14} />
            </button>
          </div>
        ))}
      </div>

      <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
        <select className="input-field" style={{ flex: '1 1 200px' }} value={addId} onChange={e => setAddId(e.target.value)} aria-label="Agregar ítem del catálogo">
          <option value="">-- Agregar del catálogo --</option>
          {catalogItems.map(c => (
            <option key={c.id} value={c.id}>
              {c.name} ({formatMoney(c.defaultPrice)}){c.category !== 'General' ? ` · stock ${c.stock}` : ''}
            </option>
          ))}
        </select>
        <button type="button" className="btn-secondary allow-busy" onClick={addRow} disabled={!addId}><Plus size={14} /> Agregar</button>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 14, gap: 12, flexWrap: 'wrap' }}>
        <span>Total de ítems: <strong>{formatMoney(total)}</strong></span>
        <button type="button" className="btn-primary" onClick={save} disabled={!dirty}>Guardar ítems</button>
      </div>

      <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 16, flexWrap: 'wrap', borderTop: '1px solid var(--panel-border)', paddingTop: 12 }}>
        <label className="btn-secondary" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
          <Camera size={14} /> Agregar fotos
          <input type="file" multiple accept="image/*" style={{ display: 'none' }} onChange={e => setFiles([...e.target.files].slice(0, 5))} />
        </label>
        {files.length > 0 && (
          <>
            <span className="muted-text">{files.length} foto(s) seleccionada(s)</span>
            <button type="button" className="btn-primary" onClick={uploadPhotos}>Subir</button>
          </>
        )}
      </div>
    </div>
  );
};

export default WorkItemsEditor;
