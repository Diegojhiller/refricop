import React, { useEffect, useState } from 'react';
import { UserPlus, ShieldCheck, Wrench } from 'lucide-react';
import api, { getErrorMessage } from '../api/axios';
import { notifyError, notifySuccess } from '../utils/notify';
import { formatDate } from '../utils/format';

const EMPTY = { name: '', email: '', password: '', role: 'Technician' };

// Alta de técnicos y administradores (solo Admin).
// El registro público siempre crea clientes, así que el personal se da de alta acá.
const TeamManager = () => {
  const [staff, setStaff] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [showForm, setShowForm] = useState(false);

  const load = async () => {
    try {
      const { data } = await api.get('/users');
      setStaff(data);
    } catch (err) {
      notifyError(getErrorMessage(err, 'No se pudo cargar el equipo'));
    }
  };

  useEffect(() => {
    let alive = true;
    api.get('/users')
      .then(({ data }) => { if (alive) setStaff(data); })
      .catch(err => notifyError(getErrorMessage(err, 'No se pudo cargar el equipo')));
    return () => { alive = false; };
  }, []);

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
        <button type="button" className="btn-primary allow-busy" onClick={() => setShowForm(!showForm)} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <UserPlus size={18} /> {showForm ? 'Cerrar' : 'Agregar integrante'}
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleCreate} className="glass-panel animate-fade-in" style={{ marginBottom: 24, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
          <div className="input-group" style={{ marginBottom: 0 }}>
            <label>Nombre</label>
            <input className="input-field" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required minLength={2} />
          </div>
          <div className="input-group" style={{ marginBottom: 0 }}>
            <label>Email</label>
            <input type="email" className="input-field" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} required />
          </div>
          <div className="input-group" style={{ marginBottom: 0 }}>
            <label>Contraseña inicial</label>
            <input type="password" className="input-field" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} required minLength={8} placeholder="Mínimo 8 caracteres" autoComplete="new-password" />
          </div>
          <div className="input-group" style={{ marginBottom: 0 }}>
            <label>Rol</label>
            <select className="input-field" value={form.role} onChange={e => setForm({ ...form, role: e.target.value })}>
              <option value="Technician">Técnico</option>
              <option value="Admin">Administrador</option>
            </select>
          </div>
          <div style={{ gridColumn: '1 / -1', display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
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
                </tr>
              ))}
              {staff.length === 0 && (
                <tr><td colSpan="4" style={{ textAlign: 'center', padding: 24, color: 'var(--text-secondary)' }}>Sin integrantes cargados.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default TeamManager;
