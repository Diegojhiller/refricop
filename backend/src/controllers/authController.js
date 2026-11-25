import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { User, Client, sequelize } from '../models/index.js';
import { httpError } from '../utils/httpError.js';

const BCRYPT_ROUNDS = 12;
// Hash ficticio para que el login tarde lo mismo exista o no el usuario (evita enumerar emails)
const DUMMY_HASH = bcrypt.hashSync('refricop-dummy-password', BCRYPT_ROUNDS);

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

  res.status(200).json({ token, user: { id: user.id, name: user.name, role: user.role, clientId } });
};

export const getTechnicians = async (req, res) => {
  const technicians = await User.findAll({
    where: { role: 'Technician' },
    attributes: ['id', 'name', 'email']
  });
  res.status(200).json(technicians);
};
