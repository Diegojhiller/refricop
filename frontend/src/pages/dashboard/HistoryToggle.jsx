import React from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';

const HistoryToggle = ({ count, open, onToggle }) => {
  if (count === 0) return null;
  return (
    <button type="button" className="btn-secondary allow-busy row" style={{ justifyContent: 'center', width: '100%' }} onClick={onToggle}>
      {open ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
      {open ? 'Ocultar historial' : `Ver historial (${count} completados o cancelados)`}
    </button>
  );
};

export default HistoryToggle;
