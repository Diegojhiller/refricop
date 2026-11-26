import React from 'react';
import { Camera, CheckCircle2 } from 'lucide-react';

export const MAX_PHOTOS = 5;

// Selector de fotos (máximo 5, igual que el servidor)
const PhotoPicker = ({ files, onChange, label = 'Evidencia fotográfica' }) => (
  <div className="input-group">
    <label>{label}</label>
    <label className="btn-secondary file-button">
      <Camera size={16} /> Seleccionar fotos
      <input type="file" multiple accept="image/*" onChange={e => onChange([...e.target.files].slice(0, MAX_PHOTOS))} />
    </label>
    {files.length > 0 && (
      <div className="file-chips">
        {files.map(f => (
          <span key={`${f.name}-${f.size}`} className="file-chip"><CheckCircle2 size={12} color="var(--success)" />{f.name}</span>
        ))}
      </div>
    )}
  </div>
);

export default PhotoPicker;
