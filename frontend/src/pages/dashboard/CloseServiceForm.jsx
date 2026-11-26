import React, { useState } from 'react';
import api, { getErrorMessage } from '../../api/axios';
import { notifySuccess, notifyError } from '../../utils/notify';
import { equipmentTypeFromNotes } from '../../config/symptoms';
import { uploadWorkPhotos } from '../../utils/workPhotos';
import EquipmentTypeSelect from '../../components/work/EquipmentTypeSelect';
import ItemPicker from '../../components/work/ItemPicker';
import { toItemsPayload } from '../../components/work/itemsPayload';
import PhotoPicker from '../../components/work/PhotoPicker';

// Cierre rápido de una visita: crea la orden ya finalizada (el servidor completa el turno)
const CloseServiceForm = ({ appointment, catalogItems, onClose, onSaved }) => {
  const [equipmentType, setEquipmentType] = useState(() => equipmentTypeFromNotes(appointment.notes));
  const [equipmentBrand, setEquipmentBrand] = useState(appointment.equipmentBrand || '');
  const [diagnosis, setDiagnosis] = useState('');
  const [items, setItems] = useState([]);
  const [files, setFiles] = useState([]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const { data: work } = await api.post('/works', {
        appointmentId: appointment.id,
        equipmentType,
        equipmentBrand,
        diagnosis,
        status: 'Finalizado',
        items: toItemsPayload(items)
      });

      let photoError = null;
      if (files.length > 0) {
        try {
          await uploadWorkPhotos(work.id, files);
        } catch (err) {
          photoError = getErrorMessage(err, 'no se pudieron subir');
        }
      }

      if (photoError) {
        notifyError(`Servicio cerrado, pero las fotos fallaron (${photoError}). Podés subirlas desde Órdenes de trabajo.`);
      } else {
        notifySuccess('¡Servicio cerrado y orden guardada correctamente!');
      }
      onSaved();
    } catch (err) {
      notifyError(getErrorMessage(err, 'Error guardando el reporte del servicio.'));
    }
  };

  return (
    <div className="glass-panel animate-fade-in stack text-left appt-card mb-md" style={{ '--status-color': 'var(--success)' }}>
      <div>
        <h3 style={{ fontSize: '1.15rem' }}>Reporte de Cierre - Turno #{appointment.id}</h3>
        <p className="muted-text">Cliente: {appointment.clientNameStr || appointment.Client?.name}</p>
      </div>

      <form onSubmit={handleSubmit} className="stack">
        <div className="form-grid">
          <div className="input-group">
            <label>Tipo de Equipo</label>
            <EquipmentTypeSelect value={equipmentType} onChange={setEquipmentType} />
          </div>
          <div className="input-group">
            <label>Marca</label>
            <input type="text" placeholder="Ej: LG, Samsung" className="input-field" value={equipmentBrand} onChange={e => setEquipmentBrand(e.target.value)} required />
          </div>
        </div>

        <div className="input-group">
          <label>Diagnóstico de la Reparación</label>
          <textarea placeholder="Explica detalladamente la intervención..." className="input-field" rows="2" value={diagnosis} onChange={e => setDiagnosis(e.target.value)} required />
        </div>

        <ItemPicker catalogItems={catalogItems} items={items} onChange={setItems} />
        <PhotoPicker files={files} onChange={setFiles} />

        <div className="form-actions">
          <button type="submit" className="btn-primary">Finalizar y Guardar Reporte</button>
          <button type="button" className="btn-secondary" onClick={onClose}>Cancelar</button>
        </div>
      </form>
    </div>
  );
};

export default CloseServiceForm;
