import React from 'react';
import { statusTone } from '../utils/status';

const StatusBadge = ({ status, prefix = '' }) => (
  <span className={`status-badge status-${statusTone(status)}`}>
    {prefix}{status}
  </span>
);

export default StatusBadge;
