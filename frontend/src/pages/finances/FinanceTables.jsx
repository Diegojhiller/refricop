import React from 'react';
import { DollarSign, TrendingUp, Edit3, Plus, Trash2 } from 'lucide-react';
import { formatMoney, formatDate } from '../../utils/format';

// Órdenes finalizadas del mes agrupadas por tipo de equipo
export const EquipmentBreakdown = ({ byEquipment, worksIncome }) => (
  <div className="glass-panel">
    <h2 className="panel-title" style={{ fontSize: '1.1rem', marginBottom: 8 }}>
      <TrendingUp color="var(--accent-cyan)" size={18} /> Desglose de Facturación por Equipo
    </h2>
    <p className="muted-text" style={{ marginBottom: 20 }}>Órdenes finalizadas este mes, agrupadas por tipo de equipo.</p>

    <div className="table-container">
      <table>
        <thead>
          <tr>
            <th>Categoría</th>
            <th style={{ textAlign: 'center' }}>Servicios</th>
            <th style={{ textAlign: 'right' }}>Participación / Total</th>
          </tr>
        </thead>
        <tbody>
          {byEquipment.map(item => {
            const share = worksIncome > 0 ? (item.total / worksIncome) * 100 : 0;
            return (
              <tr key={item.category}>
                <td data-label="Categoría">
                  <div style={{ fontWeight: 500 }}>{item.category}</div>
                  <div className="share-bar"><div style={{ width: `${share}%` }} /></div>
                </td>
                <td data-label="Servicios" style={{ textAlign: 'center' }}>{item.count}</td>
                <td data-label="Participación / Total" style={{ textAlign: 'right' }}>
                  <span className="money" style={{ display: 'block' }}>{formatMoney(item.total)}</span>
                  <span className="muted-text" style={{ fontSize: '0.7rem' }}>{Math.round(share)}% del total</span>
                </td>
              </tr>
            );
          })}
          {byEquipment.length === 0 && (
            <tr><td colSpan="3" className="empty-state">No hay órdenes finalizadas este mes.</td></tr>
          )}
        </tbody>
      </table>
    </div>
  </div>
);

// Movimientos de caja cargados a mano
export const TransactionsPanel = ({ transactions, onCreate, onEdit, onDelete }) => (
  <div className="glass-panel">
    <div className="row-between" style={{ marginBottom: 8 }}>
      <h2 className="panel-title" style={{ fontSize: '1.1rem', margin: 0 }}>
        <DollarSign color="var(--success)" size={18} /> Ajustes y Movimientos de Caja
      </h2>
      <button type="button" className="btn-primary btn-sm allow-busy" onClick={onCreate}><Plus size={14} /> Registrar</button>
    </div>
    <p className="muted-text" style={{ marginBottom: 20 }}>Montos recibidos en efectivo o egresos por gastos de taller.</p>

    <div className="table-container" style={{ maxHeight: 300, overflowY: 'auto' }}>
      <table>
        <thead>
          <tr>
            <th>Fecha</th>
            <th>Detalle</th>
            <th style={{ textAlign: 'right' }}>Monto</th>
            <th style={{ textAlign: 'right' }}>Acciones</th>
          </tr>
        </thead>
        <tbody>
          {transactions.map(tx => {
            const income = tx.type === 'Ingreso';
            return (
              <tr key={tx.id}>
                <td data-label="Fecha" style={{ fontSize: '0.8rem' }}>{formatDate(tx.date)}</td>
                <td data-label="Detalle">
                  <div style={{ fontWeight: 500, fontSize: '0.9rem' }}>{tx.description}</div>
                  <span className={`tx-tag ${income ? 'in' : 'out'}`}>{tx.type}</span>
                </td>
                <td data-label="Monto" className={income ? 'text-in' : 'text-out'} style={{ textAlign: 'right', fontWeight: 'bold' }}>
                  {income ? '+' : '-'}{formatMoney(tx.amount)}
                </td>
                <td data-label="Acciones" style={{ textAlign: 'right' }}>
                  <div className="row" style={{ justifyContent: 'flex-end', gap: 6 }}>
                    <button type="button" className="icon-action primary allow-busy" onClick={() => onEdit(tx)} title="Editar movimiento" aria-label="Editar movimiento"><Edit3 size={14} /></button>
                    <button type="button" className="icon-action danger" onClick={() => onDelete(tx.id)} title="Eliminar movimiento" aria-label="Eliminar movimiento"><Trash2 size={14} /></button>
                  </div>
                </td>
              </tr>
            );
          })}
          {transactions.length === 0 && (
            <tr><td colSpan="4" className="empty-state">No hay movimientos de caja registrados.</td></tr>
          )}
        </tbody>
      </table>
    </div>
  </div>
);
