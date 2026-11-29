import { DataTypes } from 'sequelize';
import { sequelize } from './models/index.js';

// Migraciones idempotentes (se pueden correr muchas veces sin efecto extra).
// sequelize.sync() crea tablas nuevas pero no agrega columnas a tablas existentes,
// así que los cambios de esquema sobre tablas con datos van acá.
const addColumnIfMissing = async (table, column, definition) => {
  const qi = sequelize.getQueryInterface();
  const columns = await qi.describeTable(table);
  if (columns[column]) return false;
  await qi.addColumn(table, column, definition);
  console.log(`Migración: columna ${table}.${column} agregada.`);
  return true;
};

export const runMigrations = async () => {
  // 1) Fecha de finalización de órdenes (define el mes en que se factura)
  const added = await addColumnIfMissing('RepairWorks', 'finishedAt', { type: DataTypes.DATE, allowNull: true });
  if (added) {
    // Órdenes ya finalizadas: la mejor estimación disponible es su última modificación
    // Identificadores entre comillas: PostgreSQL distingue mayúsculas
    await sequelize.query(`UPDATE "RepairWorks" SET "finishedAt" = "updatedAt" WHERE status = 'Finalizado' AND "finishedAt" IS NULL`);
    console.log('Migración: finishedAt completado para órdenes finalizadas existentes.');
  }

  // 2) Fecha del último cambio de contraseña (invalida sesiones anteriores)
  await addColumnIfMissing('Users', 'passwordChangedAt', { type: DataTypes.DATE, allowNull: true });
};
