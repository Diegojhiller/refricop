import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { KeyRound, Copy, MessageCircle } from 'lucide-react';
import api, { getErrorMessage } from '../../api/axios';
import { notifySuccess, notifyError } from '../../utils/notify';
import { confirmDialog } from '../../utils/confirm';

// WhatsApp necesita el número solo con dígitos; los celulares argentinos sin código de país se completan
const whatsappNumber = (phone = '') => {
  const digits = phone.replace(/\D/g, '');
  if (!digits) return null;
  return digits.startsWith('54') ? digits : `549${digits.replace(/^0/, '')}`;
};

// "Olvidé mi contraseña" sin email: el Admin genera una contraseña temporal y se la pasa al usuario
const ResetPasswordButton = ({ userId, name, phone }) => {
  const [result, setResult] = useState(null);

  const handleReset = async () => {
    const ok = await confirmDialog({
      title: 'Resetear contraseña',
      message: `Se generará una contraseña temporal para ${name} y se cerrarán sus sesiones abiertas. ¿Continuar?`,
      confirmText: 'Generar contraseña'
    });
    if (!ok) return;
    try {
      const { data } = await api.post(`/users/${userId}/reset-password`);
      setResult(data);
    } catch (err) {
      notifyError(getErrorMessage(err, 'No se pudo resetear la contraseña'));
    }
  };

  const message = result && `Hola ${name}, tu nueva contraseña temporal de Refricop es: ${result.temporaryPassword}\nIngresá con ${result.email} y cambiala desde "Mi cuenta".`;
  const wa = whatsappNumber(phone);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(result.temporaryPassword);
      notifySuccess('Contraseña copiada');
    } catch {
      notifyError('No se pudo copiar: seleccionala a mano');
    }
  };

  return (
    <>
      <button type="button" className="btn-secondary btn-sm" onClick={handleReset}
        title="Resetear contraseña" aria-label={`Resetear contraseña de ${name}`}>
        <KeyRound size={14} /> Resetear contraseña
      </button>

      {/* Portal: se muestra sobre cualquier otro modal (por ejemplo, la ficha del cliente) */}
      {result && createPortal(
        <div className="modal-backdrop confirm-backdrop">
          <div className="glass-panel animate-fade-in modal-card modal-sm">
            <h3 className="modal-title">Contraseña temporal</h3>
            <p className="muted-text" style={{ marginBottom: 12 }}>
              Pasásela a {name} por un medio privado. Al ingresar conviene que la cambie desde &quot;Mi cuenta&quot;.
            </p>
            <div className="subpanel row-between" style={{ marginBottom: 16 }}>
              <code className="temp-password">{result.temporaryPassword}</code>
              <button type="button" className="btn-secondary btn-sm allow-busy" onClick={copy}><Copy size={14} /> Copiar</button>
            </div>
            <div className="form-actions">
              {wa && (
                <a className="btn-primary btn-sm" style={{ justifyContent: 'center', flex: 1 }} target="_blank" rel="noopener noreferrer"
                  href={`https://wa.me/${wa}?text=${encodeURIComponent(message)}`}>
                  <MessageCircle size={14} /> Enviar por WhatsApp
                </a>
              )}
              <button type="button" className="btn-secondary allow-busy grow" onClick={() => setResult(null)}>Listo</button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  );
};

export default ResetPasswordButton;
