import React, { useCallback, useContext, useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { PackagePlus, Tag } from 'lucide-react';
import api, { getErrorMessage } from '../api/axios';
import { AuthContext } from '../context/authContextValue';
import { formatMoney } from '../utils/format';
import { notifyError } from '../utils/notify';
import { tracksStock } from '../config/equipment';
import CatalogItemForm from './catalog/CatalogItemForm';
import CatalogItemModal from './catalog/CatalogItemModal';
import StockRequestsPanel from './catalog/StockRequestsPanel';

const StockBadge = ({ item }) => {
  if (!tracksStock(item) || item.stock >= 5) return null;
  return item.stock === 0
    ? <div className="stock-badge danger">Sin Stock</div>
    : <div className="stock-badge warning">Stock Bajo ({item.stock})</div>;
};

const CatalogManager = () => {
  const { user } = useContext(AuthContext);
  const isAdmin = user?.role === 'Admin';
  const isClient = user?.role === 'Client';
  const location = useLocation();
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [requests, setRequests] = useState([]);
  const [showNew, setShowNew] = useState(false);
  const [selected, setSelected] = useState(null);

  const loadCatalog = useCallback(() => api.get('/catalog').then(({ data }) => setItems(data)).catch(console.error), []);

  useEffect(() => {
    loadCatalog();
    if (!isClient) {
      api.get('/stock-requests')
        .then(({ data }) => setRequests(data))
        .catch(err => notifyError(getErrorMessage(err, 'No se pudieron cargar los pedidos de stock')));
    }
  }, [loadCatalog, isClient]);

  const outOfStock = items.filter(item => tracksStock(item) && item.stock === 0).length;
  const lowStockOnly = !isClient && new URLSearchParams(location.search).get('stock') === 'low';
  const lowStockItems = items.filter(item => tracksStock(item) && item.stock < 5);
  const visibleItems = lowStockOnly ? lowStockItems : items;

  const clearStockFilter = () => {
    const params = new URLSearchParams(location.search);
    params.delete('stock');
    const search = params.toString();
    navigate({ pathname: location.pathname, search: search ? `?${search}` : '' }, { replace: true });
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Catálogo de Tareas y Repuestos</h1>
          <p>Fijación de los costos estándar de taller.</p>
        </div>
        {isAdmin && (
          <button type="button" className="btn-primary row" onClick={() => setShowNew(true)}>
            <PackagePlus size={18} /> Agregar Ítem
          </button>
        )}
      </div>

      {lowStockOnly && (
        <div className="glass-panel row-between mb-md" role="status">
          <span>
            Mostrando <strong>{visibleItems.length}</strong> {visibleItems.length === 1 ? 'repuesto' : 'repuestos'} con menos de 5 unidades.
          </span>
          <button type="button" className="btn-secondary btn-sm allow-busy" onClick={clearStockFilter}>
            Ver catálogo completo
          </button>
        </div>
      )}

      {outOfStock > 0 && !isClient && (
        <div className="glass-panel animate-fade-in appt-card row mb-md" style={{ '--status-color': 'var(--danger)', gap: 12 }}>
          <span style={{ fontSize: '1.5rem' }}>⚠️</span>
          <div>
            <strong style={{ color: 'var(--danger)' }}>Alertas de Stock Crítico</strong>
            <p className="muted-text" style={{ marginTop: 4 }}>
              Tienes {outOfStock} repuestos sin stock disponible. Aprueba solicitudes de abastecimiento pendientes para reponer stock.
            </p>
          </div>
        </div>
      )}

      {showNew && (
        <div className="glass-panel animate-fade-in appt-card mb-md" style={{ '--status-color': 'var(--accent-cyan)' }}>
          <h3 style={{ marginBottom: 16 }}>Nuevo Ítem del Catálogo</h3>
          <CatalogItemForm onCancel={() => setShowNew(false)} onSaved={() => { setShowNew(false); loadCatalog(); }} />
        </div>
      )}

      <div className="row" style={{ gap: 24, alignItems: 'flex-start' }}>
        <div style={{ flex: isClient ? '1 1 100%' : 3, minWidth: 'min(300px, 100%)' }}>
          <div className="catalog-grid">
            {visibleItems.map(item => (
              <div key={item.id} className={`glass-panel catalog-card ${tracksStock(item) && item.stock === 0 ? 'out' : ''}`}>
                <Tag size={20} color="var(--accent-blue)" className="catalog-card-icon" />
                <StockBadge item={item} />
                <h3 style={{ marginBottom: 8 }}>{item.name}</h3>
                <span className="category-tag">{item.category}</span>
                <p className="muted-text" style={{ margin: '12px 0 16px', minHeight: 40 }}>{item.description || 'Sin descripción detallada.'}</p>
                <div className="row-between">
                  <strong className="money" style={{ fontSize: '1.25rem' }}>{formatMoney(item.defaultPrice)}</strong>
                  <div className="row">
                    {tracksStock(item) && (
                      <span style={{ fontSize: '0.8rem', color: item.stock === 0 ? 'var(--danger)' : 'var(--text-secondary)', fontWeight: item.stock === 0 ? 'bold' : 'normal' }}>
                        Stock: {item.stock} u.
                      </span>
                    )}
                    <button type="button" className="btn-secondary btn-sm allow-busy" onClick={() => setSelected(item)}>Ver Detalles</button>
                  </div>
                </div>
              </div>
            ))}
            {visibleItems.length === 0 && (
              <div className="muted-text" style={{ gridColumn: '1 / -1' }}>
                {lowStockOnly ? 'No hay repuestos con menos de 5 unidades.' : 'No hay ítems en el catálogo.'}
              </div>
            )}
          </div>
        </div>

        {!isClient && (
          <div style={{ flex: 1, minWidth: 'min(280px, 100%)' }}>
            <StockRequestsPanel
              requests={requests}
              isAdmin={isAdmin}
              onResolved={(updated, approved) => {
                setRequests(prev => prev.map(r => (r.id === updated.id ? updated : r)));
                if (approved) loadCatalog();
              }}
            />
          </div>
        )}
      </div>

      {selected && (
        <CatalogItemModal
          key={selected.id}
          item={selected}
          role={user?.role}
          onClose={() => setSelected(null)}
          onChanged={(updated) => { setSelected(updated); loadCatalog(); }}
          onRequestSent={(req) => { setRequests(prev => [req, ...prev]); setSelected(null); }}
        />
      )}
    </div>
  );
};

export default CatalogManager;
