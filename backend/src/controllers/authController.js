import bcrypt from 'bcrypt';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { User, Client, sequelize } from '../models/index.js';
import { httpError } from '../utils/httpError.js';

const BCRYPT_ROUNDS = 12;
// Hash ficticio para que el login tarde lo mismo exista o no el usuario (evita enumerar emails)
const DUMMY_HASH = bcrypt.hashSync('refricop-dummy-password', BCRYPT_ROUNDS);

// Emite un JWT y devuelve la sesión con el mismo formato que el login
const issueSession = async (user) => {
  let clientId = null;
  if (user.role === 'Client') {
    const clientRecord = await Client.findOne({ where: { userId: user.id } });
    clientId = clientRecord ? clientRecord.id : null;
  }

  const token = jwt.sign(
    { id: user.id, email: user.email, role: user.role, name: user.name, clientId },
    process.env.JWT_SECRET,
    { expiresIn: '24h' }
  );
  return { token, user: { id: user.id, name: user.name, role: user.role, clientId } };
};

// Guarda una contraseña nueva e invalida las sesiones anteriores.
// Se redondea al segundo (el JWT guarda segundos) para que el token que se emite a continuación siga valiendo.
const setPassword = async (user, password) => {
  user.password = await bcrypt.hash(password, BCRYPT_ROUNDS);
  user.passwordChangedAt = new Date(Math.floor(Date.now() / 1000) * 1000);
  await user.save();
};

// Contraseña temporal legible para dictar por teléfono (sin 0/O, 1/l/I)
const TEMP_ALPHABET = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const temporaryPassword = () => Array.from({ length: 10 }, () => TEMP_ALPHABET[crypto.randomInt(TEMP_ALPHABET.length)]).join('');

// Registro público: SIEMPRE crea un Cliente. El rol que mande el navegador se ignora.
export const register = async (req, res) => {
  const { name, email, password, phone, address } = req.body;

  const existingUser = await User.findOne({ where: { email } });
  if (existingUser) throw httpError(400, 'Ese correo ya está registrado');

  const hashedPassword = await bcrypt.hash(password, BCRYPT_ROUNDS);

  const newUser = await sequelize.transaction(async (transaction) => {
    const user = await User.create({ name, email, password: hashedPassword, role: 'Client' }, { transaction });
    await Client.create({
      name,
      email,
      phone: phone || 'Sin teléfono',
      address: address || 'Sin dirección',
      userId: user.id
    }, { transaction });
    return user;
  });

  res.status(201).json({ message: 'Usuario registrado exitosamente', userId: newUser.id });
};

// Alta de Técnicos / Admins: solo un Admin autenticado
export const createStaffUser = async (req, res) => {
  const { name, email, password, role } = req.body;

  const existingUser = await User.findOne({ where: { email } });
  if (existingUser) throw httpError(400, 'Ese correo ya está registrado');

  const hashedPassword = await bcrypt.hash(password, BCRYPT_ROUNDS);
  const user = await User.create({ name, email, password: hashedPassword, role });

  res.status(201).json({ id: user.id, name: user.name, email: user.email, role: user.role });
};

export const login = async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ where: { email } });

  const validPassword = await bcrypt.compare(password, user ? user.password : DUMMY_HASH);
  // Mismo mensaje y código para "no existe" y "contraseña incorrecta"
  if (!user || !validPassword) throw httpError(401, 'Email o contraseña incorrectos');

  res.status(200).json(await issueSession(user));
};

// Cambio de contraseña del propio usuario. Cierra las otras sesiones y devuelve una nueva.
export const changePassword = async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const user = await User.findByPk(req.user.id);
  if (!user) throw httpError(401, 'Sesión inválida o expirada');

  if (!(await bcrypt.compare(currentPassword, user.password))) {
    throw httpError(400, 'La contraseña actual no es correcta');
  }
  if (currentPassword === newPassword) throw httpError(400, 'La contraseña nueva tiene que ser distinta de la actual');

  await setPassword(user, newPassword);
  res.json(await issueSession(user));
};

// "Olvidé mi contraseña" sin email: el Admin genera una contraseña temporal y se la pasa al usuario.
// Las sesiones abiertas de esa cuenta se cierran.
export const resetUserPassword = async (req, res) => {
  const { id } = req.validParams;
  if (id === req.user.id) throw httpError(400, 'Para tu propia cuenta usá "Mi cuenta → Cambiar contraseña"');

  const user = await User.findByPk(id);
  if (!user) throw httpError(404, 'Usuario no encontrado');

  const password = temporaryPassword();
  await setPassword(user, password);
  res.json({ email: user.email, temporaryPassword: password });
};

export const getTechnicians = async (req, res) => {
  const technicians = await User.findAll({
    where: { role: 'Technician' },
    attributes: ['id', 'name', 'email']
  });
  res.status(200).json(technicians);
};
