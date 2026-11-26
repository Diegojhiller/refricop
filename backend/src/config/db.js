import { Sequelize } from 'sequelize';
import dotenv from 'dotenv';
dotenv.config({ quiet: true });

let sequelize;

if (process.env.MYSQL_ADDON_URI) {
  sequelize = new Sequelize(process.env.MYSQL_ADDON_URI, {
    dialect: 'mysql',
    logging: false,
  });
} else {
  sequelize = new Sequelize(
    process.env.DB_NAME,
    process.env.DB_USER,
    process.env.DB_PASS,
    {
      host: process.env.DB_HOST,
      port: process.env.DB_PORT || 3306,
      dialect: process.env.DB_DIALECT || 'mysql',
      logging: false, // Desactivar log de SQL para consola limpia
    }
  );
}

const connectDB = async () => {
  try {
    await sequelize.authenticate();
    console.log('Base de datos conectada correctamente.');
  } catch (error) {
    if (error.original && error.original.code === 'ER_BAD_DB_ERROR') {
      console.error(`La base de datos '${process.env.DB_NAME}' no existe. Créala con: CREATE DATABASE ${process.env.DB_NAME};`);
    } else {
      console.error('No se pudo conectar a la base de datos:', error.message);
    }
    process.exit(1);
  }
};

export { sequelize, connectDB };
