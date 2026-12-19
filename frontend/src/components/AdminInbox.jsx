import React, { useEffect, useState } from 'react';
import { MessageSquare, Star, Eye, EyeOff, Trash2, Check, Phone, Mail } from 'lucide-react';
import api, { getErrorMessage } from '../api/axios';
import { notifyError, notifySuccess } from '../utils/notify';
import { confirmDialog } from '../utils/confirm';
import { formatDateTime } from '../utils/format';

// Panel del admin: consultas recibidas desde la web y moderación de reseñas
const AdminInbox = () => {
  const [queries, setQueries] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [showRead, setShowRead] = useState(false);


  useEffect(() => {
    let alive = true;
    Promise.all([api.get('/queries'), api.get('/reviews/all')])
      .then(([{ data: q }, { data: r }]) => { if (alive) { setQueries(q); setReviews(r); } })
      .catch(err => notifyError(getErrorMessage(err, 'No se pudieron cargar consultas y reseñas')));
    return () => { alive = false; };
  }, []);

  const toggleRead = async (q) => {
    try {
      const { data } = await api.put(`/queries/${q.id}`, { read: !q.read });
      setQueries(prev => prev.map(x => (x.id === q.id ? data : x)));
    } catch (err) {
      notifyError(getErrorMessage(err));
    }
  };

  const toggleReview = async (rev) => {
    try {
      const { data } = await api.put(`/reviews/${rev.id}`, { showOnLanding: !rev.showOnLanding });
      setReviews(prev => prev.map(x => (x.id === rev.id ? { ...x, showOnLanding: data.showOnLanding } : x)));
      notifySuccess(data.showOnLanding ? 'La reseña se muestra en la web' : 'Reseña oculta de la web');
    } catch (err) {
      notifyError(getErrorMessage(err));
    }
  };

  const deleteReview = async (rev) => {
    if (!(await confirmDialog({ title: 'Eliminar reseña', message: 'La reseña se borra definitivamente. Si solo querés que no aparezca en la web, usá "Ocultar".', confirmText: 'Eliminar', danger: true }))) return;
    try {
      await api.delete(`/reviews/${rev.id}`);
      setReviews(prev => prev.filter(x => x.id !== rev.id));
    } catch (err) {
      notifyError(getErrorMessage(err));
    }
  };

  const unread = queries.filter(q => !q.read);
  const visibleQueries = showRead ? queries : unread;

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '24px', marginTop: '24px' }}>
      <div id="dashboard-queries" className="glass-panel">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
          <h2 style={{ fontSize: '1.15rem', display: 'flex', alignItems: 'center', gap: 8 }}>
            <MessageSquare size={18} color="var(--accent-cyan)" /> Consultas de la web
            {unread.length > 0 && <span className="status-badge status-warning">{unread.length} sin leer</span>}
          </h2>
          <button type="button" className="btn-secondary allow-busy" style={{ padding: '6px 12px', fontSize: '0.8rem' }} onClick={() => setShowRead(!showRead)}>
            {showRead ? 'Solo sin leer' : 'Ver todas'}
          </button>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxHeight: 420, overflowY: 'auto' }}>
          {visibleQueries.map(q => (
            <div key={q.id} style={{ padding: 12, borderRadius: 10, border: '1px solid var(--panel-border)', opacity: q.read ? 0.65 : 1 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                <strong>{q.name}</strong>
                <span className="muted-text" style={{ fontSize: '0.75rem' }}>{formatDateTime(q.createdAt)}</span>
              </div>
              <p style={{ margin: '6px 0', fontSize: '0.9rem', whiteSpace: 'pre-wrap' }}>{q.message}</p>
              <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', alignItems: 'center', fontSize: '0.82rem' }}>
                {q.phone && <a href={`tel:${q.phone}`}><Phone size={13} /> {q.phone}</a>}
                {q.email && <a href={`mailto:${q.email}`}><Mail size={13} /> {q.email}</a>}
                {!q.phone && !q.email && <span className="muted-text" style={{ fontSize: '0.78rem' }}>Sin datos de contacto</span>}
                <button type="button" className="btn-secondary allow-busy" style={{ marginLeft: 'auto', padding: '4px 10px', fontSize: '0.78rem' }} onClick={() => toggleRead(q)}>
                  <Check size={13} /> {q.read ? 'Marcar no leída' : 'Marcar leída'}
                </button>
              </div>
            </div>
          ))}
          {visibleQueries.length === 0 && <p className="muted-text" style={{ textAlign: 'center', padding: 16 }}>No hay consultas {showRead ? '' : 'sin leer'}.</p>}
        </div>
      </div>

      <div className="glass-panel">
        <h2 style={{ fontSize: '1.15rem', display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
          <Star size={18} color="var(--warning)" /> Reseñas de clientes
        </h2>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxHeight: 420, overflowY: 'auto' }}>
          {reviews.map(rev => (
            <div key={rev.id} style={{ padding: 12, borderRadius: 10, border: '1px solid var(--panel-border)', opacity: rev.showOnLanding ? 1 : 0.6 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                <span style={{ color: 'var(--warning)' }}>{'★'.repeat(rev.rating)}{'☆'.repeat(5 - rev.rating)}</span>
                <span className="muted-text" style={{ fontSize: '0.75rem' }}>{rev.Client?.name || 'Cliente'} · {formatDateTime(rev.createdAt)}</span>
              </div>
              {rev.comment && <p style={{ margin: '6px 0', fontSize: '0.9rem' }}>"{rev.comment}"</p>}
              <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                <button type="button" className="btn-secondary allow-busy" style={{ padding: '4px 10px', fontSize: '0.78rem' }} onClick={() => toggleReview(rev)}>
                  {rev.showOnLanding ? <><EyeOff size={13} /> Ocultar de la web</> : <><Eye size={13} /> Mostrar en la web</>}
                </button>
                <button type="button" className="btn-secondary allow-busy" style={{ padding: '4px 10px', fontSize: '0.78rem', color: 'var(--danger)' }} onClick={() => deleteReview(rev)} aria-label="Eliminar reseña">
                  <Trash2 size={13} />
                </button>
              </div>
            </div>
          ))}
          {reviews.length === 0 && <p className="muted-text" style={{ textAlign: 'center', padding: 16 }}>Todavía no hay reseñas.</p>}
        </div>
      </div>
    </div>
  );
};

export default AdminInbox;
