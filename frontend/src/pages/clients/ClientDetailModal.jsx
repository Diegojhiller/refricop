import React, { useState } from 'react';
import { Trash2, Pencil } from 'lucide-react';
import api, { getErrorMessage } from '../../api/axios';
import { notifySuccess, notifyError } from '../../utils/notify';
import { confirmDialog } from '../../utils/confirm';
import { formatMoney } from '../../utils/format';
import ResetPasswordButton from '../../components/account/ResetPasswordButton';
import ClientTimeline from './ClientTimeline';

const toForm = (c) => ({ name: c.name, phone: c.phone, address: c.address, email: c.email || '', notes: c.notes || '' });

// Ficha del cliente: datos, edición, historial y (para el Admin) borrado y reseteo de contraseña
const ClientDetailModal = ({ client, isAdmin, onClose, onChanged }) => {
  const [editForm, setEditForm] = useState(null);
  const set = (field) => (e) => setEditForm(f => ({ ...f, [field]: e.target.value }));

  const appointments = client.Appointments || [];
  const totalSpend = appointments
    .filter(a => a.RepairWork?.status === 'Finalizado')
    .reduce((sum, a) => sum + (parseFloat(a.RepairWork.totalCost) || 0), 0);

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      await api.put(`/clients/${client.id}`, editForm);
      setEditForm(null);
      notifySuccess('Datos del cliente actualizados');
      onChanged(client.id);
    } catch (err) {
      notifyError(getErrorMessage(err, 'No se pudo actualizar el cliente'));
    }
  };

  const handleDeleteClient = async () => {
    const ok = await confirmDialog({
      title: 'Eliminar cliente',
      message: `Se eliminará la ficha de ${client.name}. Solo es posible si no tiene turnos registrados.`,
      confirmText: 'Eliminar',
      danger: true
    });
    if (!ok) return;
    try {
      await api.delete(`/clients/${client.id}`);
      notifySuccess('Cliente eliminado');
      onChanged(null);
    } catch (err) {
      notifyError(getErrorMessage(err, 'No se pudo eliminar el cliente'));
    }
  };

  const handleDeleteAppointment = async (apptId) => {
    const ok = await confirmDialog({ title: 'Eliminar turno', message: 'Se borrará el turno junto con su orden de trabajo, fotos y reseña. Esta acción no se puede deshacer.', confirmText: 'Eliminar', danger: true });
    if (!ok) return;
    try {
      await api.delete(`/appointments/${apptId}`);
      notifySuccess('Turno eliminado correctamente.');
      onChanged(client.id);
    } catch (err) {
      notifyError(getErrorMessage(err, 'Error al eliminar el turno.'));
    }
  };

  return (
    <div className="modal-backdrop">
      <div className="glass-panel animate-fade-in modal-card" style={{ maxWidth: 600, padding: 24 }}>
        <div className="row-between row-top" style={{ marginBottom: 20 }}>
          <div>
            <span className="eyebrow">Ficha de Historial Técnico</span>
            <h2 style={{ marginTop: 4, fontSize: '1.5rem' }}>{client.name}</h2>
          </div>
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            {!editForm && (
              <button type="button" className="btn-secondary btn-sm allow-busy" onClick={() => setEditForm(toForm(client))}>
                <Pencil size={14} /> Editar
              </button>
            )}
            {isAdmin && !editForm && client.User && (
              <ResetPasswordButton userId={client.User.id} name={client.name} phone={client.phone} />
            )}
            {isAdmin && !editForm && appointments.length === 0 && !client.userId && (
              <button type="button" className="btn-secondary btn-sm btn-outline-danger" onClick={handleDeleteClient} aria-label="Eliminar cliente">
                <Trash2 size={14} />
              </button>
            )}
            <button type="button" className="btn-secondary btn-sm allow-busy" onClick={onClose}>Cerrar</button>
          </div>
        </div>

        {editForm && (
          <form onSubmit={handleSave} className="form-grid mb-md" style={{ gap: 12 }}>
            <div className="input-group">
              <label>Nombre</label>
              <input className="input-field" value={editForm.name} onChange={set('name')} required />
            </div>
            <div className="input-group">
              <label>Teléfono</label>
              <input className="input-field" value={editForm.phone} onChange={set('phone')} required />
            </div>
            <div className="input-group" style={{ gridColumn: '1 / -1' }}>
              <label>Dirección</label>
              <input className="input-field" value={editForm.address} onChange={set('address')} required />
            </div>
            <div className="input-group">
              <label>Email</label>
              <input type="email" className="input-field" value={editForm.email} onChange={set('email')} />
            </div>
            <div className="input-group">
              <label>Notas internas</label>
              <input className="input-field" value={editForm.notes} onChange={set('notes')} placeholder="Ej: tocar timbre B" />
            </div>
            <div className="row" style={{ gridColumn: '1 / -1' }}>
              <button type="submit" className="btn-primary">Guardar cambios</button>
              <button type="button" className="btn-secondary allow-busy" onClick={() => setEditForm(null)}>Cancelar</button>
            </div>
          </form>
        )}

        <div className="subpanel form-grid mb-md" style={{ gap: 12 }}>
          <div>
            <span className="muted-text">Teléfono</span>
            <p style={{ fontWeight: 500 }}>{client.phone}</p>
          </div>
          <div>
            <span className="muted-text">Email</span>
            <p style={{ fontWeight: 500 }}>{client.email || client.User?.email || 'N/A'}</p>
          </div>
          <div style={{ gridColumn: '1 / -1' }}>
            <span className="muted-text">Dirección</span>
            <p style={{ fontWeight: 500 }}>{client.address}</p>
          </div>
        </div>

        <div className="form-grid mb-md" style={{ gap: 12 }}>
          <div className="glass-panel kpi-mini" style={{ '--kpi-color': 'var(--accent-blue)', justifyContent: 'center', flexDirection: 'column', gap: 4 }}>
            <span className="kpi-mini-label">Servicios Programados</span>
            <strong style={{ fontSize: '1.2rem' }}>{appointments.length} Visitas</strong>
          </div>
          <div className="glass-panel kpi-mini" style={{ '--kpi-color': 'var(--success)', justifyContent: 'center', flexDirection: 'column', gap: 4 }}>
            <span className="kpi-mini-label">Fidelidad / Inversión</span>
            <strong className="money" style={{ fontSize: '1.2rem' }}>{formatMoney(totalSpend)}</strong>
          </div>
        </div>

        <h3 style={{ fontSize: '1rem', marginBottom: 16, borderBottom: '1px solid var(--panel-border)', paddingBottom: 8 }}>
          Línea de Tiempo de Visitas y Trabajos
        </h3>
        <ClientTimeline appointments={appointments} onDeleteAppointment={isAdmin ? handleDeleteAppointment : null} />
      </div>
    </div>
  );
};

export default ClientDetailModal;
