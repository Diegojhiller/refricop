import React, { useState } from 'react';
import api, { getErrorMessage } from '../../api/axios';
import { notifyError } from '../../utils/notify';
import { toLocalDateInput } from '../../utils/format';

// Alta o edición de un movimiento de caja manual. Con `transaction` edita; sin ella crea.
const TransactionModal = ({ transaction, onClose, onSaved }) => {
  const [form, setForm] = useState(() => (transaction
    ? { description: transaction.description, amount: transaction.amount, type: transaction.type, date: toLocalDateInput(transaction.date) }
    : { description: '', amount: '', type: 'Ingreso', date: toLocalDateInput() }));
  const set = (field) => (e) => setForm(f => ({ ...f, [field]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    const payload = {
      description: form.description,
      amount: parseFloat(form.amount) || 0,
      type: form.type,
      // Mediodía local: la fecha no se corre de día por la zona horaria
      date: new Date(`${form.date}T12:00:00`)
    };
    try {
      if (transaction) await api.put(`/finances/transactions/${transaction.id}`, payload);
      else await api.post('/finances/transactions', payload);
      onSaved();
    } catch (err) {
      notifyError(getErrorMessage(err, 'Error al guardar movimiento de caja'));
    }
  };

  return (
    <div className="modal-backdrop">
      <div className="glass-panel animate-fade-in modal-card" style={{ maxWidth: 400 }}>
        <h3 style={{ marginBottom: 16 }}>{transaction ? 'Editar Movimiento' : 'Registrar Movimiento de Caja'}</h3>
        <form onSubmit={handleSubmit} className="stack" style={{ gap: 12 }}>
          <div className="input-group">
            <label htmlFor="tx-description">Descripción / Detalle</label>
            <input id="tx-description" type="text" className="input-field" placeholder="Ej: Cobro en efectivo service adicional" value={form.description} onChange={set('description')} required />
          </div>
          <div className="input-group">
            <label htmlFor="tx-amount">Monto ($)</label>
            <input id="tx-amount" type="number" step="0.01" min="0.01" className="input-field" placeholder="0.00" value={form.amount} onChange={set('amount')} required />
          </div>
          <div className="input-group">
            <label htmlFor="tx-type">Tipo de Movimiento</label>
            <select id="tx-type" className="input-field" value={form.type} onChange={set('type')}>
              <option value="Ingreso">Ingreso (+)</option>
              <option value="Egreso">Egreso (-)</option>
            </select>
          </div>
          <div className="input-group">
            <label htmlFor="tx-date">Fecha</label>
            <input id="tx-date" type="date" className="input-field" value={form.date} onChange={set('date')} required />
          </div>
          <div className="form-actions">
            <button type="submit" className="btn-primary">Guardar</button>
            <button type="button" className="btn-secondary allow-busy grow" onClick={onClose}>Cancelar</button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default TransactionModal;
