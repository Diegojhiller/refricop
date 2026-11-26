import React, { useCallback, useContext, useEffect, useState } from 'react';
import { UserPlus, ShieldCheck, Wrench } from 'lucide-react';
import api, { getErrorMessage } from '../api/axios';
import { AuthContext } from '../context/authContextValue';
import { notifyError, notifySuccess } from '../utils/notify';
import { formatDate } from '../utils/format';
import ResetPasswordButton from '../components/account/ResetPasswordButton';

const EMPTY = { name: '', email: '', password: '', role: 'Technician' };

// Alta de técnicos y administradores (solo Admin).
// El registro público siempre crea clientes, así que el personal se da de alta acá.
const TeamManager = () => {
  const { user } = useContext(AuthContext);
  const [staff, setStaff] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [showForm, setShowForm] = useState(false);
  const set = (field) => (e) => setForm(f => ({ ...f, [field]: e.target.value }));

  const load = useCallback(() => api.get('/users')
    .then(({ data }) => setStaff(data))
    .catch(err => notifyError(getErrorMessage(err, 'No se pudo cargar el equipo'))), []);

  useEffect(() => { load(); }, [load]);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await api.post('/users', form);
      notifySuccess(`${form.role === 'Admin' ? 'Administrador' : 'Técnico'} creado. Ya puede iniciar sesión con su email y contraseña.`);
      setForm(EMPTY);
      setShowForm(false);
      load();
    } catch (err) {
      notifyError(getErrorMessage(err, 'No se pudo crear el usuario'));
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Equipo</h1>
          <p>Técnicos y administradores con acceso al sistema.</p>
        </div>
        <button type="button" className="btn-primary allow-busy row" onClick={() => setShowForm(!showForm)}>
          <UserPlus size={18} /> {showForm ? 'Cerrar' : 'Agregar integrante'}
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleCreate} className="glass-panel animate-fade-in form-grid mb-md" style={{ gap: 12 }}>
          <div className="input-group">
            <label>Nombre</label>
            <input className="input-field" value={form.name} onChange={set('name')} required minLength={2} />
          </div>
          <div className="input-group">
            <label>Email</label>
            <input type="email" className="input-field" value={form.email} onChange={set('email')} required />
          </div>
          <div className="input-group">
            <label>Contraseña inicial</label>
            <input type="password" className="input-field" value={form.password} onChange={set('password')} required minLength={8} placeholder="Mínimo 8 caracteres" autoComplete="new-password" />
          </div>
          <div className="input-group">
            <label>Rol</label>
            <select className="input-field" value={form.role} onChange={set('role')}>
              <option value="Technician">Técnico</option>
              <option value="Admin">Administrador</option>
            </select>
          </div>
          <div className="row" style={{ gridColumn: '1 / -1' }}>
            <button type="submit" className="btn-primary">Crear usuario</button>
            <span className="muted-text">Compartile la contraseña inicial por un medio privado.</span>
          </div>
        </form>
      )}

      <div className="glass-panel">
        <div className="table-container">
          <table>
            <thead>
              <tr>
                <th>Nombre</th>
                <th>Email</th>
                <th>Rol</th>
                <th>Alta</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {staff.map(u => (
                <tr key={u.id}>
                  <td data-label="Nombre" style={{ fontWeight: 500 }}>{u.name}</td>
                  <td data-label="Email">{u.email}</td>
                  <td data-label="Rol">
                    <span className={`status-badge ${u.role === 'Admin' ? 'status-progress' : 'status-info'}`}>
                      {u.role === 'Admin' ? <><ShieldCheck size={12} /> Administrador</> : <><Wrench size={12} /> Técnico</>}
                    </span>
                  </td>
                  <td data-label="Alta">{formatDate(u.createdAt)}</td>
                  <td data-label="Acciones">
                    {u.id === user?.id
                      ? <span className="muted-text">Vos (usá Mi cuenta)</span>
                      : <ResetPasswordButton userId={u.id} name={u.name} />}
                  </td>
                </tr>
              ))}
              {staff.length === 0 && (
                <tr><td colSpan="5" className="empty-state">Sin integrantes cargados.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default TeamManager;
