import React, { useState } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import api, { getErrorMessage } from '../../api/axios';
import { notifySuccess, notifyError } from '../../utils/notify';
import { confirmDialog } from '../../utils/confirm';
import { formatMoney } from '../../utils/format';
import { tracksStock } from '../../config/equipment';
import CatalogItemForm from './CatalogItemForm';

// Pedido de reposición de stock (técnicos y Admin)
const StockRequestForm = ({ item, onSent }) => {
  const [quantity, setQuantity] = useState(1);
  const [notes, setNotes] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const { data } = await api.post('/stock-requests', { serviceCatalogId: item.id, quantity: Number(quantity), notes });
      notifySuccess(`Pedido enviado: ${quantity} unidad(es) de "${item.name}".`);
      onSent(data);
    } catch (err) {
      notifyError(getErrorMessage(err, 'No se pudo enviar el pedido'));
    }
  };

  return (
    <form onSubmit={handleSubmit} className="form-divider stack" style={{ gap: 12 }}>
      <div>
        <h4 style={{ fontSize: '1rem', marginBottom: 6 }}>📦 Solicitar Abastecimiento o Detalles</h4>
        <p className="muted-text">Envía una solicitud al administrador del taller para encargar más repuestos o consultar detalles específicos.</p>
      </div>
      <div className="input-group">
        <label>Cantidad a Solicitar</label>
        <input type="number" min="1" className="input-field" value={quantity} onChange={e => setQuantity(e.target.value)} required />
      </div>
      <div className="input-group">
        <label>Notas / Especificaciones</label>
        <textarea placeholder="Ej: Necesitamos capacitor de 35uF 450V para aire LG..." className="input-field" rows="3" value={notes} onChange={e => setNotes(e.target.value)} />
      </div>
      <button type="submit" className="btn-primary">Enviar Solicitud al Administrador</button>
    </form>
  );
};

const CatalogItemModal = ({ item, role, onClose, onChanged, onRequestSent }) => {
  const [editing, setEditing] = useState(false);
  const isAdmin = role === 'Admin';
  const isStaff = role === 'Admin' || role === 'Technician';

  const handleDelete = async () => {
    const ok = await confirmDialog({
      title: 'Eliminar del catálogo',
      message: `¿Eliminar "${item.name}"? Si ya se usó en alguna orden no se podrá borrar (para no romper esas órdenes).`,
      confirmText: 'Eliminar',
      danger: true
    });
    if (!ok) return;
    try {
      await api.delete(`/catalog/${item.id}`);
      notifySuccess('Ítem eliminado del catálogo');
      onChanged(null);
    } catch (err) {
      notifyError(getErrorMessage(err, 'No se pudo eliminar el ítem'));
    }
  };

  return (
    <div className="modal-backdrop">
      <div className="glass-panel animate-fade-in modal-card" style={{ maxWidth: 520 }}>
        <div className="row-between modal-title" style={{ marginBottom: 20 }}>
          <h3 style={{ fontSize: '1.3rem' }}>{editing ? 'Editar ítem' : 'Detalle de Catálogo'}</h3>
          <div className="row">
            {isAdmin && !editing && (
              <>
                <button type="button" className="btn-secondary allow-busy btn-sm" onClick={() => setEditing(true)} aria-label="Editar ítem">
                  <Pencil size={15} /> Editar
                </button>
                <button type="button" className="btn-secondary btn-sm btn-outline-danger" onClick={handleDelete} aria-label="Eliminar ítem del catálogo">
                  <Trash2 size={15} />
                </button>
              </>
            )}
            <button type="button" className="btn-secondary allow-busy btn-sm" onClick={onClose}>Cerrar</button>
          </div>
        </div>

        {editing ? (
          <CatalogItemForm item={item} onCancel={() => setEditing(false)} onSaved={(updated) => { setEditing(false); onChanged(updated); }} />
        ) : (
          <>
            <span className="category-tag">{item.category}</span>
            <h2 style={{ fontSize: '1.6rem', margin: '8px 0' }}>{item.name}</h2>
            <p className="muted-text" style={{ lineHeight: 1.5, whiteSpace: 'pre-line', marginBottom: 16 }}>
              {item.description || 'Sin descripción detallada registrada.'}
            </p>

            <div className="subpanel row-between mb-md" style={{ padding: 16 }}>
              <div>
                <span className="muted-text" style={{ display: 'block' }}>Precio Estándar</span>
                <strong className="money" style={{ fontSize: '1.3rem' }}>{formatMoney(item.defaultPrice)}</strong>
              </div>
              {tracksStock(item) && (
                <div>
                  <span className="muted-text" style={{ display: 'block' }}>Stock Disponible</span>
                  <strong style={{ fontSize: '1.3rem', color: item.stock < 5 ? 'var(--danger)' : 'var(--text-primary)' }}>{item.stock} unidades</strong>
                </div>
              )}
            </div>

            {tracksStock(item) && isStaff && <StockRequestForm item={item} onSent={onRequestSent} />}
          </>
        )}
      </div>
    </div>
  );
};

export default CatalogItemModal;
