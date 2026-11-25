import { DataTypes } from 'sequelize';
import { sequelize } from '../config/db.js';

// Configuración general clave/valor (ej. meta de facturación mensual)
const Setting = sequelize.define('Setting', {
  key: {
    type: DataTypes.STRING(100),
    primaryKey: true,
  },
  value: {
    type: DataTypes.TEXT,
    allowNull: true,
  }
}, {
  timestamps: true
});

export default Setting;
