import React, { useState } from 'react';
import api, { getErrorMessage } from '../../api/axios';
import { notifySuccess, notifyError } from '../../utils/notify';
import SymptomSelect from '../../components/SymptomSelect';
import { isAirConditioner } from '../../config/symptoms';

// Pedido de visita técnica desde el panel del cliente
export const BookVisitModal = ({ onClose, onSaved }) => {
  const [form, setForm] = useState({ date: '', symptom: '', details: '', brand: '', model: '', frigocalories: '' });
  const set = (field) => (e) => setForm(f => ({ ...f, [field]: e.target ? e.target.value : e }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await api.post('/appointments', {
        date: new Date(form.date).toISOString(),
        notes: form.details ? `${form.symptom} - Detalle: ${form.details}` : form.symptom,
        equipmentBrand: form.brand,
        equipmentModel: form.model,
        equipmentFrigocalories: form.frigocalories
      });
      notifySuccess('¡Turno solicitado con éxito! El administrador lo revisará pronto.');
      onSaved();
    } catch (err) {
      notifyError(getErrorMessage(err, 'Error al solicitar el turno.'));
    }
  };

  return (
    <div className="modal-backdrop">
      <div className="glass-panel animate-fade-in modal-card modal-sm">
        <h3 className="modal-title">🗓️ Solicitar Visita Técnica</h3>
        <form onSubmit={handleSubmit} className="stack">
          <div className="input-group">
            <label>Fecha y Hora Propuesta</label>
            <input type="datetime-local" className="input-field" value={form.date} onChange={set('date')} required />
          </div>
          <div className="input-group">
            <label>Síntoma o Falla del Equipo</label>
            <SymptomSelect value={form.symptom} onChange={set('symptom')} required />
          </div>
          <div className="input-group">
            <label>Detalles adicionales (Opcional)</label>
            <textarea placeholder="Comentarios de lo que le ocurre al equipo..." className="input-field" rows="2" value={form.details} onChange={set('details')} />
          </div>

          {isAirConditioner(form.symptom) && (
            <div className="form-grid-sm subpanel">
              <div className="input-group">
                <label>Marca del Aire</label>
                <input type="text" placeholder="Ej: LG" className="input-field" value={form.brand} onChange={set('brand')} />
              </div>
              <div className="input-group">
                <label>Modelo</label>
                <input type="text" placeholder="Ej: Split" className="input-field" value={form.model} onChange={set('model')} />
              </div>
              <div className="input-group">
                <label>Frigorías</label>
                <input type="text" placeholder="Ej: 3000" className="input-field" value={form.frigocalories} onChange={set('frigocalories')} />
              </div>
            </div>
          )}
          <div className="form-actions">
            <button type="submit" className="btn-primary">Solicitar Turno</button>
            <button type="button" className="btn-secondary" onClick={onClose}>Cancelar</button>
          </div>
        </form>
      </div>
    </div>
  );
};

// Calificación de un servicio completado
export const ReviewModal = ({ appointmentId, onClose, onSaved }) => {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await api.post('/reviews', { rating, comment, appointmentId });
      notifySuccess('¡Muchas gracias por tu reseña! Tu opinión nos ayuda a mejorar.');
      onSaved();
    } catch (err) {
      notifyError(getErrorMessage(err, 'Error al enviar la reseña.'));
    }
  };

  return (
    <div className="modal-backdrop">
      <div className="glass-panel animate-fade-in modal-card modal-sm" style={{ textAlign: 'center' }}>
        <h3 style={{ fontSize: '1.25rem', marginBottom: 8 }}>⭐ Calificar Servicio</h3>
        <p className="muted-text" style={{ marginBottom: 16 }}>Tu calificación nos ayuda a mantener los más altos estándares de calidad.</p>

        <form onSubmit={handleSubmit} className="stack text-left">
          <div className="star-picker" role="radiogroup" aria-label="Puntaje">
            {[1, 2, 3, 4, 5].map(star => (
              <button key={star} type="button" className={star <= rating ? 'on' : ''} onClick={() => setRating(star)}
                role="radio" aria-checked={star === rating} aria-label={`${star} estrellas`}>★</button>
            ))}
          </div>
          <div className="input-group">
            <label>Comentario / Experiencia</label>
            <textarea placeholder="Cuéntanos qué te pareció la puntualidad, prolijidad y trato del técnico..." className="input-field" rows="3" value={comment} onChange={e => setComment(e.target.value)} />
          </div>
          <div className="form-actions">
            <button type="submit" className="btn-primary">Enviar Calificación</button>
            <button type="button" className="btn-secondary grow" onClick={onClose}>Cancelar</button>
          </div>
        </form>
      </div>
    </div>
  );
};
