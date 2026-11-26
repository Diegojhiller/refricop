import React, { useContext, useState } from 'react';
import { KeyRound } from 'lucide-react';
import api, { getErrorMessage } from '../../api/axios';
import { AuthContext } from '../../context/authContextValue';
import { notifySuccess, notifyError } from '../../utils/notify';

const ROLE_LABELS = { Admin: 'Administrador', Technician: 'Técnico', Client: 'Cliente' };

// "Mi cuenta": datos del usuario y cambio de contraseña.
// Al cambiarla, el servidor cierra las demás sesiones y devuelve una nueva para este dispositivo.
const AccountModal = ({ onClose }) => {
  const { user, loginContext } = useContext(AuthContext);
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const set = (field) => (e) => setForm(f => ({ ...f, [field]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (form.newPassword !== form.confirm) return notifyError('Las contraseñas nuevas no coinciden');
    try {
      const { data } = await api.put('/auth/password', { currentPassword: form.currentPassword, newPassword: form.newPassword });
      loginContext(data.user, data.token);
      notifySuccess('Contraseña actualizada. Se cerraron las sesiones en otros dispositivos.');
      onClose();
    } catch (err) {
      notifyError(getErrorMessage(err, 'No se pudo cambiar la contraseña'));
    }
  };

  return (
    <div className="modal-backdrop">
      <div className="glass-panel animate-fade-in modal-card modal-sm">
        <h3 className="modal-title">Mi cuenta</h3>
        <p style={{ marginBottom: 16 }}>
          <strong>{user?.name}</strong>
          <span className="muted-text" style={{ display: 'block' }}>{ROLE_LABELS[user?.role] || user?.role}</span>
        </p>

        <form onSubmit={handleSubmit} className="stack" style={{ gap: 12 }}>
          <h4 className="row" style={{ fontSize: '1rem' }}><KeyRound size={16} /> Cambiar contraseña</h4>
          <div className="input-group">
            <label htmlFor="current-password">Contraseña actual</label>
            <input id="current-password" type="password" className="input-field" value={form.currentPassword} onChange={set('currentPassword')} required autoComplete="current-password" />
          </div>
          <div className="input-group">
            <label htmlFor="new-password">Contraseña nueva</label>
            <input id="new-password" type="password" className="input-field" value={form.newPassword} onChange={set('newPassword')} required minLength={8} placeholder="Mínimo 8 caracteres" autoComplete="new-password" />
          </div>
          <div className="input-group">
            <label htmlFor="confirm-password">Repetir contraseña nueva</label>
            <input id="confirm-password" type="password" className="input-field" value={form.confirm} onChange={set('confirm')} required minLength={8} autoComplete="new-password" />
          </div>
          <div className="form-actions">
            <button type="submit" className="btn-primary">Guardar contraseña</button>
            <button type="button" className="btn-secondary allow-busy" onClick={onClose}>Cerrar</button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AccountModal;
