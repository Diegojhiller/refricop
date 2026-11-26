import { DataTypes } from 'sequelize';
import { sequelize } from '../config/db.js';

const User = sequelize.define('User', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  },
  name: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  email: {
    type: DataTypes.STRING,
    allowNull: false,
    unique: true,
  },
  password: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  role: {
    type: DataTypes.ENUM('Admin', 'Technician', 'Client'),
    defaultValue: 'Client',
  },
  // Las sesiones (JWT) emitidas antes de esta fecha dejan de valer
  passwordChangedAt: {
    type: DataTypes.DATE,
    allowNull: true,
  }
}, {
  timestamps: true
});

export default User;
