import React, { useCallback, useEffect, useState } from 'react';
import { DollarSign, TrendingUp } from 'lucide-react';
import api, { getErrorMessage } from '../api/axios';
import { notifyError } from '../utils/notify';
import { formatMoney } from '../utils/format';
import { confirmDialog } from '../utils/confirm';
import { DEFAULT_MONTHLY_GOAL } from '../config/finance';
import { GoalEditor, GoalProgress } from './finances/MonthlyGoal';
import { EquipmentBreakdown, TransactionsPanel } from './finances/FinanceTables';
import TransactionModal from './finances/TransactionModal';

const Metric = ({ label, value, icon, color, valueColor }) => (
  <div className="glass-panel kpi-mini" style={{ '--kpi-color': color }}>
    <div className="kpi-mini-icon" style={{ padding: 16, borderRadius: 12 }}>{icon}</div>
    <div>
      <div className="kpi-mini-label" style={{ fontSize: '0.85rem', marginBottom: 4 }}>{label}</div>
      <div className="kpi-mini-value" style={{ fontSize: '1.7rem', color: valueColor }}>{value}</div>
    </div>
  </div>
);

// Todos los números vienen calculados del servidor (misma función que el panel de inicio)
const FinanceDashboard = () => {
  const [finances, setFinances] = useState(null);
  // null = cerrado; {} = movimiento nuevo; { transaction } = edición
  const [txModal, setTxModal] = useState(null);

  const load = useCallback(() => api.get('/finances')
    .then(({ data }) => setFinances(data))
    .catch(err => notifyError(getErrorMessage(err, 'Error cargando finanzas'))), []);

  useEffect(() => { load(); }, [load]);

  const handleDelete = async (id) => {
    const ok = await confirmDialog({ title: 'Eliminar movimiento', message: '¿Seguro que deseas eliminar este movimiento de caja?', confirmText: 'Eliminar', danger: true });
    if (!ok) return;
    try {
      await api.delete(`/finances/transactions/${id}`);
      load();
    } catch (err) {
      notifyError(getErrorMessage(err, 'Error al eliminar movimiento de caja'));
    }
  };

  if (!finances) return <div className="loading-state">Calculando contabilidad...</div>;

  const { month } = finances;
  const goal = finances.monthlyGoal || DEFAULT_MONTHLY_GOAL;

  return (
    <div className="page-fade">
      <div className="page-header" style={{ alignItems: 'flex-start' }}>
        <div>
          <h1>Caja y Finanzas</h1>
          <p>Métricas contables y proyecciones de facturación basadas en datos reales.</p>
        </div>
        <GoalEditor goal={goal} onSaved={(value) => setFinances(f => ({ ...f, monthlyGoal: value }))} />
      </div>

      <div className="kpi-grid" style={{ gap: 20 }}>
        <Metric label="Facturado este mes" value={formatMoney(month.income)} icon={<DollarSign size={28} />} color="var(--success)" />
        <Metric label="Egresos / Gastos (Mes)" value={formatMoney(month.expenses)} icon={<DollarSign size={28} />} color="var(--danger)" valueColor="var(--danger)" />
        <Metric label="Balance Neto (Mes)" value={formatMoney(month.net)} icon={<TrendingUp size={28} />} color="var(--accent-cyan)" valueColor="var(--accent-cyan)" />
        <Metric label="Caja Histórica Total" value={formatMoney(finances.historicNet)} icon={<DollarSign size={28} />} color="var(--warning)" />
      </div>

      <GoalProgress income={month.income} goal={goal} />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(320px, 100%), 1fr))', gap: 24 }}>
        <EquipmentBreakdown byEquipment={month.byEquipment} worksIncome={month.worksIncome} />
        <TransactionsPanel
          transactions={finances.manualTransactions || []}
          onCreate={() => setTxModal({})}
          onEdit={(transaction) => setTxModal({ transaction })}
          onDelete={handleDelete}
        />
      </div>

      {txModal && (
        <TransactionModal
          key={txModal.transaction?.id ?? 'nuevo'}
          transaction={txModal.transaction}
          onClose={() => setTxModal(null)}
          onSaved={() => { setTxModal(null); load(); }}
        />
      )}
    </div>
  );
};

export default FinanceDashboard;
