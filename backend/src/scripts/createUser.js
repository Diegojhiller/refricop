// Crea un usuario Admin o Técnico desde la terminal (para el primer Admin del sistema).
// Uso:
//   npm run create-user -- --name "Diego" --email diego@refricop.com --password "ClaveSegura123" --role Admin
// Si el email ya existe, se actualizan su contraseña y su rol.
import bcrypt from 'bcrypt';
import { sequelize, User } from '../models/index.js';
import { createStaffSchema } from '../validation/schemas.js';

const args = process.argv.slice(2);
const get = (flag) => {
  const i = args.indexOf(`--${flag}`);
  return i >= 0 ? args[i + 1] : undefined;
};

const parsed = createStaffSchema.safeParse({
  name: get('name'),
  email: get('email'),
  password: get('password'),
  role: get('role') || 'Admin'
});

if (!parsed.success) {
  console.error('Datos inválidos:');
  parsed.error.issues.forEach(i => console.error(`  --${i.path.join('.')}: ${i.message}`));
  console.error('\nUso: npm run create-user -- --name "Nombre" --email mail@dominio.com --password "MinimoOcho" --role Admin|Technician');
  process.exit(1);
}

const { name, email, password, role } = parsed.data;

try {
  await sequelize.authenticate();
  await sequelize.sync();
  const hashed = await bcrypt.hash(password, 12);
  const existing = await User.findOne({ where: { email } });
  if (existing) {
    await existing.update({ name, password: hashed, role });
    console.log(`Usuario actualizado: ${email} (${role})`);
  } else {
    await User.create({ name, email, password: hashed, role });
    console.log(`Usuario creado: ${email} (${role})`);
  }
} catch (err) {
  console.error('Error:', err.message);
  process.exitCode = 1;
} finally {
  await sequelize.close();
}
