import { DataTypes } from 'sequelize';
import { sequelize } from '../config/db.js';

// Pedido de reposición de stock hecho por un técnico (antes vivía solo en el navegador)
const StockRequest = sequelize.define('StockRequest', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  },
  quantity: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  notes: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
  status: {
    type: DataTypes.ENUM('Pendiente', 'Aprobado', 'Rechazado'),
    allowNull: false,
    defaultValue: 'Pendiente',
  },
  resolvedAt: {
    type: DataTypes.DATE,
    allowNull: true,
  }
}, {
  timestamps: true
});

export default StockRequest;
