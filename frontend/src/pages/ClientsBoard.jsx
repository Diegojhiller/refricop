import React, { useCallback, useContext, useEffect, useState } from 'react';
import { UserPlus, Search, Clock } from 'lucide-react';
import api, { getErrorMessage } from '../api/axios';
import { AuthContext } from '../context/authContextValue';
import { notifyError } from '../utils/notify';
import ClientDetailModal from './clients/ClientDetailModal';

const EMPTY = { name: '', phone: '', address: '', email: '' };

// Busca por nombre, dirección o teléfono (ignorando espacios y guiones)
const matches = (c, term) => {
  if (!term) return true;
  const digits = term.replace(/\D/g, '');
  return (c.name || '').toLowerCase().includes(term)
    || (c.address || '').toLowerCase().includes(term)
    || (digits && (c.phone || '').replace(/\D/g, '').includes(digits));
};

// Admin: todos los clientes. Técnico: solo los que tuvieron turnos con él (lo filtra el servidor).
const ClientsBoard = () => {
  const { user } = useContext(AuthContext);
  const isAdmin = user?.role === 'Admin';
  const [clients, setClients] = useState([]);
  const [search, setSearch] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [newClient, setNewClient] = useState(EMPTY);
  const [selectedId, setSelectedId] = useState(null);

  const load = useCallback(() => api.get('/clients')
    .then(({ data }) => setClients(data))
    .catch(e => notifyError(getErrorMessage(e, 'No se pudieron cargar los clientes'))), []);

  useEffect(() => { load(); }, [load]);

  const handleAddClient = async (e) => {
    e.preventDefault();
    try {
      await api.post('/clients', newClient);
      setShowNew(false);
      setNewClient(EMPTY);
      load();
    } catch (err) {
      notifyError(getErrorMessage(err, 'Error creando cliente'));
    }
  };

  const term = search.trim().toLowerCase();
  const filtered = clients.filter(c => matches(c, term));
  const selected = clients.find(c => c.id === selectedId);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Gestión de Clientes</h1>
          <p>{isAdmin ? 'Directorio de personas y domicilios a asistir.' : 'Clientes que tuvieron visitas con vos.'}</p>
        </div>
        {isAdmin && (
          <button type="button" className="btn-primary row" onClick={() => setShowNew(true)}>
            <UserPlus size={18} /> Nuevo Cliente
          </button>
        )}
      </div>

      {showNew && (
        <div className="glass-panel animate-fade-in appt-card mb-md" style={{ '--status-color': 'var(--accent-blue)' }}>
          <h3 style={{ marginBottom: 16 }}>Registrar Nuevo Cliente</h3>
          <form className="form-grid" style={{ gap: 12 }} onSubmit={handleAddClient}>
            <input type="text" placeholder="Nombre completo" aria-label="Nombre completo" className="input-field" value={newClient.name} onChange={e => setNewClient({ ...newClient, name: e.target.value })} required />
            <input type="text" placeholder="Celular" aria-label="Celular" className="input-field" value={newClient.phone} onChange={e => setNewClient({ ...newClient, phone: e.target.value })} required />
            <input type="text" placeholder="Domicilio / Dpto" aria-label="Domicilio" className="input-field" value={newClient.address} onChange={e => setNewClient({ ...newClient, address: e.target.value })} required />
            <input type="email" placeholder="Correo (opcional)" aria-label="Correo" className="input-field" value={newClient.email} onChange={e => setNewClient({ ...newClient, email: e.target.value })} />
            <div className="row" style={{ gridColumn: '1 / -1' }}>
              <button type="submit" className="btn-primary">Guardar</button>
              <button type="button" className="btn-secondary allow-busy" onClick={() => setShowNew(false)}>Cancelar</button>
            </div>
          </form>
        </div>
      )}

      <div className="glass-panel animate-fade-in row mb-md" style={{ padding: 16, flexWrap: 'nowrap' }}>
        <Search size={20} color="var(--text-secondary)" />
        <input
          type="text"
          placeholder="Buscar por nombre, dirección o teléfono..."
          aria-label="Buscar clientes"
          className="input-field grow search-input"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="glass-panel animate-fade-in">
        <div className="table-container">
          <table>
            <thead>
              <tr>
                <th>Nombre</th>
                <th>Teléfono</th>
                <th>Dirección</th>
                <th>Email</th>
                <th style={{ textAlign: 'center' }}>Historial</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(c => (
                <tr key={c.id} onClick={() => setSelectedId(c.id)} style={{ cursor: 'pointer' }}>
                  <td data-label="Nombre" style={{ fontWeight: 500 }}>{c.name}</td>
                  <td data-label="Teléfono">{c.phone}</td>
                  <td data-label="Dirección">{c.address}</td>
                  <td data-label="Email" className="muted-text">{c.email || 'N/A'}</td>
                  <td data-label="Historial" style={{ textAlign: 'center' }}>
                    <button type="button" className="btn-secondary btn-sm allow-busy" onClick={(e) => { e.stopPropagation(); setSelectedId(c.id); }}>
                      <Clock size={12} /> Ver Historial
                    </button>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr><td colSpan="5" className="empty-state">{term ? 'No hay clientes que coincidan con la búsqueda.' : 'No hay clientes registrados aún.'}</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {selected && (
        <ClientDetailModal
          key={selected.id}
          client={selected}
          isAdmin={isAdmin}
          onClose={() => setSelectedId(null)}
          onChanged={(keepId) => { setSelectedId(keepId); load(); }}
        />
      )}
    </div>
  );
};

export default ClientsBoard;
