import React, { useCallback, useContext, useEffect, useState } from 'react';
import { FilePlus2, CheckCircle2, Download, Eye, Activity, Clock, CalendarDays } from 'lucide-react';
import { AuthContext } from '../context/authContextValue';
import api from '../api/axios';
import { formatMoney } from '../utils/format';
import StatusBadge from '../components/StatusBadge';
import NewWorkOrderForm from './work-orders/NewWorkOrderForm';
import WorkDetailModal from './work-orders/WorkDetailModal';
import PendingAppointments from './work-orders/PendingAppointments';

const KpiMini = ({ label, value, icon, color }) => (
  <div className="glass-panel kpi-mini" style={{ '--kpi-color': color }}>
    <div className="kpi-mini-icon">{icon}</div>
    <div>
      <div className="kpi-mini-label">{label}</div>
      <div className="kpi-mini-value">{value}</div>
    </div>
  </div>
);

// jsPDF pesa ~400 KB: se descarga recién al pedir el primer PDF
const downloadPDF = async (w) => {
  const appt = w.Appointment;
  const client = appt?.Client || {
    name: appt?.clientNameStr || 'Consumidor Final',
    address: appt?.clientAddressStr || 'Dato no provisto'
  };
  const items = w.RepairItems?.length > 0
    ? w.RepairItems.map(item => ({
      description: item.ServiceCatalog?.name || 'Repuesto / Mano de Obra general',
      quantity: item.quantity,
      priceApplied: item.priceApplied
    }))
    : [{ description: 'Servicio general reportado', quantity: 1, priceApplied: w.totalCost }];
  const { generateQuotePDF } = await import('../utils/pdfGenerator');
  generateQuotePDF({ ...w, items }, client);
};

const WorkOrders = () => {
  const { user } = useContext(AuthContext);
  const isAdmin = user?.role === 'Admin';
  const [works, setWorks] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [catalogItems, setCatalogItems] = useState([]);
  const [statusFilter, setStatusFilter] = useState('Todas');
  const [selectedWork, setSelectedWork] = useState(null);
  // null = formulario oculto; { appointment } = abierto (con o sin turno precargado)
  const [creating, setCreating] = useState(null);

  const loadWorks = useCallback(() => api.get('/works').then(({ data }) => setWorks(data)).catch(console.error), []);
  const loadAppointments = useCallback(() => api.get('/appointments').then(({ data }) => setAppointments(data)).catch(console.error), []);
  const loadCatalog = useCallback(() => api.get('/catalog').then(({ data }) => setCatalogItems(data)).catch(console.error), []);

  useEffect(() => {
    loadWorks();
    loadAppointments();
    loadCatalog();
  }, [loadWorks, loadAppointments, loadCatalog]);

  const count = (status) => works.filter(w => w.status === status).length;
  const filteredWorks = statusFilter === 'Todas' ? works : works.filter(w => w.status === statusFilter);
  const appointmentsWithoutWork = appointments.filter(appt =>
    !works.some(w => w.appointmentId === appt.id) && appt.status !== 'Cancelado' && appt.status !== 'Completado');

  const tabs = [
    { name: 'Todas', count: works.length },
    { name: 'En Progreso', count: count('En Progreso') },
    { name: 'Esperando Repuestos', count: count('Esperando Repuestos') },
    { name: 'Finalizado', count: count('Finalizado') }
  ];

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Órdenes de Trabajo</h1>
          <p>Mantenimientos de Aires y Lavarropas de Carga Frontal en curso.</p>
        </div>
        <button type="button" className="btn-primary row" onClick={() => setCreating(creating ? null : { appointment: null })}>
          <FilePlus2 size={18} />
          {creating ? 'Ocultar Creador' : 'Crear Orden de Trabajo'}
        </button>
      </div>

      <div className="kpi-grid">
        <KpiMini label="Turnos por Procesar" value={appointmentsWithoutWork.length} icon={<CalendarDays size={24} />} color="var(--accent-cyan)" />
        <KpiMini label="En progreso" value={count('En Progreso')} icon={<Activity size={24} />} color="var(--accent-blue)" />
        <KpiMini label="Esperando Repuestos" value={count('Esperando Repuestos')} icon={<Clock size={24} />} color="var(--warning)" />
        <KpiMini label="Finalizadas (Historial)" value={count('Finalizado')} icon={<CheckCircle2 size={24} />} color="var(--success)" />
      </div>

      <PendingAppointments appointments={appointmentsWithoutWork} onCreate={(appt) => setCreating({ appointment: appt })} />

      <div className="pill-tabs">
        {tabs.map(tab => (
          <button key={tab.name} type="button" onClick={() => setStatusFilter(tab.name)}
            className={`allow-busy ${statusFilter === tab.name ? 'btn-primary' : 'btn-secondary'}`}>
            {tab.name}
            <span className="pill-count">{tab.count}</span>
          </button>
        ))}
      </div>

      {creating && (
        <NewWorkOrderForm
          key={creating.appointment?.id ?? 'nueva'}
          appointments={appointments}
          catalogItems={catalogItems}
          initialAppointment={creating.appointment}
          onSaved={() => { setCreating(null); loadWorks(); loadAppointments(); loadCatalog(); }}
        />
      )}

      <div className="glass-panel animate-fade-in">
        <div className="table-container">
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Cliente (Turno)</th>
                <th>Equipo Intervenido</th>
                <th>Diagnóstico</th>
                <th>Evidencias</th>
                <th>Coste</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {filteredWorks.map(w => (
                <tr key={w.id}>
                  <td data-label="ID" style={{ fontWeight: 600 }}>#{w.id}</td>
                  <td data-label="Cliente">{w.Appointment?.clientNameStr || w.Appointment?.Client?.name || 'Cliente'}</td>
                  <td data-label="Equipo">
                    <div>{w.equipmentType} - {w.equipmentBrand}</div>
                    {(w.equipmentModel || w.equipmentFrigocalories) && (
                      <div style={{ fontSize: '0.75rem', color: 'var(--accent-cyan)', marginTop: 2 }}>
                        {w.equipmentModel && <span>{w.equipmentModel}</span>}
                        {w.equipmentFrigocalories && <span> ({w.equipmentFrigocalories} frig.)</span>}
                      </div>
                    )}
                  </td>
                  <td data-label="Diagnóstico">{w.diagnosis || '-'}</td>
                  <td data-label="Evidencias">{w.RepairPhotos?.length || 0} Fotos</td>
                  <td data-label="Costo" className="money">{formatMoney(w.totalCost)}</td>
                  <td data-label="Estado"><StatusBadge status={w.status} /></td>
                  <td data-label="Acciones">
                    <div className="row">
                      <button type="button" className="icon-action info allow-busy" onClick={() => setSelectedWork(w)} title="Ver detalles" aria-label="Ver detalles">
                        <Eye size={18} />
                      </button>
                      <button type="button" className="icon-action primary allow-busy" onClick={() => downloadPDF(w)} title="Descargar ticket PDF" aria-label="Descargar ticket PDF">
                        <Download size={18} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filteredWorks.length === 0 && (
                <tr><td colSpan="8" className="empty-state">No hay reportes de órdenes generadas aún.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {selectedWork && (
        <WorkDetailModal
          key={selectedWork.id}
          work={selectedWork}
          catalogItems={catalogItems}
          isAdmin={isAdmin}
          onClose={() => setSelectedWork(null)}
          onDownloadPDF={downloadPDF}
          onChanged={({ refreshCatalog } = {}) => { loadWorks(); if (refreshCatalog) loadCatalog(); }}
        />
      )}
    </div>
  );
};

export default WorkOrders;
