import React from 'react';
import api, { getErrorMessage } from '../../api/axios';
import { notifySuccess, notifyError } from '../../utils/notify';
import { formatDateTime } from '../../utils/format';

const TONE = { Aprobado: 'success', Rechazado: 'muted', Pendiente: 'warning' };

// Pedidos de reposición. Al aprobar, el servidor suma el stock en la misma operación.
const StockRequestsPanel = ({ requests, isAdmin, onResolved }) => {
  const resolve = async (id, approve) => {
    try {
      const { data } = await api.put(`/stock-requests/${id}/${approve ? 'approve' : 'reject'}`);
      if (approve) notifySuccess('Pedido aprobado: el stock se actualizó.');
      onResolved(data, approve);
    } catch (err) {
      notifyError(getErrorMessage(err, 'No se pudo actualizar el pedido'));
    }
  };

  return (
    <div id="stock-requests" className="glass-panel" style={{ position: 'sticky', top: 24 }}>
      <h3 style={{ marginBottom: 12, fontSize: '1.1rem' }}>📋 Solicitudes de Stock</h3>
      <p className="muted-text" style={{ marginBottom: 16 }}>Pedidos de reposición de los técnicos. Al aprobar, el stock se suma automáticamente.</p>

      <div className="stack" style={{ gap: 12, maxHeight: 450, overflowY: 'auto', paddingRight: 4 }}>
        {requests.map(r => (
          <div key={r.id} className="subpanel" style={{ fontSize: '0.85rem' }}>
            <div className="row-between" style={{ marginBottom: 6 }}>
              <strong style={{ color: 'var(--accent-cyan)' }}>{r.ServiceCatalog?.name || 'Ítem eliminado'}</strong>
              <span className={`status-badge status-${TONE[r.status] || 'muted'}`}>{r.status}</span>
            </div>
            <div className="muted-text" style={{ marginBottom: 6 }}>
              Cantidad: <strong>{r.quantity} u.</strong> • {r.requester?.name || 'Técnico'} • {formatDateTime(r.createdAt)}
            </div>
            {r.notes && <p className="muted-text" style={{ fontStyle: 'italic', marginBottom: 8 }}>&quot;{r.notes}&quot;</p>}

            {isAdmin && r.status === 'Pendiente' && (
              <div className="row" style={{ marginTop: 8 }}>
                <button type="button" className="btn-primary btn-sm grow" style={{ justifyContent: 'center' }} onClick={() => resolve(r.id, true)}>Aprobar</button>
                <button type="button" className="btn-secondary btn-sm btn-outline-danger grow" style={{ justifyContent: 'center' }} onClick={() => resolve(r.id, false)}>Rechazar</button>
              </div>
            )}
          </div>
        ))}
        {requests.length === 0 && <span className="empty-state" style={{ fontStyle: 'italic' }}>No hay solicitudes de stock.</span>}
      </div>
    </div>
  );
};

export default StockRequestsPanel;
