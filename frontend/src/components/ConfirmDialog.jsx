import React, { useEffect, useRef, useState, useCallback } from 'react';
import { AlertTriangle } from 'lucide-react';
import { registerConfirmHost } from '../utils/confirm';

// Diálogo de confirmación propio (reemplaza a window.confirm). Se monta una vez en App.
export const ConfirmHost = () => {
  const [dialog, setDialog] = useState(null);
  const confirmBtn = useRef(null);

  const close = useCallback((result) => {
    setDialog((current) => {
      current?.resolve(result);
      return null;
    });
  }, []);

  useEffect(() => {
    registerConfirmHost(setDialog);
    return () => registerConfirmHost(null);
  }, []);

  useEffect(() => {
    if (!dialog) return undefined;
    confirmBtn.current?.focus();
    const onKey = (e) => { if (e.key === 'Escape') close(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dialog, close]);

  if (!dialog) return null;

  const { title = 'Confirmar acción', message, confirmText = 'Confirmar', cancelText = 'Volver', danger = false } = dialog;

  return (
    <div className="modal-backdrop confirm-backdrop" onClick={() => close(false)} role="presentation">
      <div
        className="glass-panel modal-card animate-fade-in"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: '420px' }}
      >
        <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-start', marginBottom: '20px' }}>
          {danger && <AlertTriangle size={24} color="var(--danger)" style={{ flexShrink: 0, marginTop: '2px' }} />}
          <div>
            <h3 id="confirm-title" style={{ fontSize: '1.15rem', marginBottom: '6px' }}>{title}</h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem', lineHeight: 1.5 }}>{message}</p>
          </div>
        </div>
        <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
          <button type="button" className="btn-secondary allow-busy" onClick={() => close(false)}>{cancelText}</button>
          <button
            ref={confirmBtn}
            type="button"
            className={`${danger ? 'btn-danger' : 'btn-primary'} allow-busy`}
            onClick={() => close(true)}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ConfirmHost;
