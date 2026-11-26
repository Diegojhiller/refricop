import React, { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { formatMoney } from '../../utils/format';

// Selección de repuestos/servicios del catálogo para una orden nueva.
// `items` es [{ serviceCatalogId, name, priceApplied, quantity }]; el servidor recalcula los precios.
const ItemPicker = ({ catalogItems, items, onChange, label = 'Repuestos / Servicios aplicados' }) => {
  const [itemId, setItemId] = useState('');
  const [qty, setQty] = useState(1);

  const add = () => {
    const cat = catalogItems.find(i => i.id === Number(itemId));
    if (!cat) return;
    const quantity = Math.max(1, parseInt(qty, 10) || 1);
    const exists = items.some(i => i.serviceCatalogId === cat.id);
    onChange(exists
      ? items.map(i => (i.serviceCatalogId === cat.id ? { ...i, quantity: i.quantity + quantity } : i))
      : [...items, { serviceCatalogId: cat.id, name: cat.name, priceApplied: parseFloat(cat.defaultPrice), quantity }]);
    setItemId('');
    setQty(1);
  };

  return (
    <div className="input-group">
      <label><strong>{label}</strong></label>
      <div className="row">
        <select className="input-field grow" value={itemId} onChange={e => setItemId(e.target.value)} aria-label="Ítem del catálogo">
          <option value="">-- Añadir desde el catálogo --</option>
          {catalogItems.map(item => (
            <option key={item.id} value={item.id}>{item.name} ({formatMoney(item.defaultPrice)})</option>
          ))}
        </select>
        <input type="number" min="1" className="input-field" style={{ width: 80 }} value={qty} onChange={e => setQty(e.target.value)} aria-label="Cantidad" />
        <button type="button" className="btn-secondary allow-busy" onClick={add} disabled={!itemId}>Añadir</button>
      </div>

      {items.length > 0 && (
        <ul className="item-list">
          {items.map(item => (
            <li key={item.serviceCatalogId}>
              <span>{item.name} (x{item.quantity})</span>
              <span className="row">
                <span className="money">{formatMoney(item.priceApplied * item.quantity)}</span>
                <button type="button" className="icon-action danger allow-busy" aria-label={`Quitar ${item.name}`}
                  onClick={() => onChange(items.filter(i => i.serviceCatalogId !== item.serviceCatalogId))}>
                  <Trash2 size={15} />
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default ItemPicker;
