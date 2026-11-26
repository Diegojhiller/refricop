import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { AuthContext } from './context/authContextValue';
import { Bell } from 'lucide-react';
import Landing from './pages/Landing';
import Sidebar from './components/Sidebar';
import MobileBottomNav from './components/MobileBottomNav';
import ConfirmHost from './components/ConfirmDialog';
import ThemeToggle from './components/ThemeToggle';
import BrandMark from './components/BrandMark';
import { io } from 'socket.io-client';
import api, { API_HOST } from './api/axios';
import { ToastContainer, toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { formatDateTime } from './utils/format';

// Cada página se descarga recién cuando se visita (bundle inicial más chico)
const Login = React.lazy(() => import('./pages/Login'));
const Register = React.lazy(() => import('./pages/Register'));
const Dashboard = React.lazy(() => import('./pages/Dashboard'));
const ClientsBoard = React.lazy(() => import('./pages/ClientsBoard'));
const CatalogManager = React.lazy(() => import('./pages/CatalogManager'));
const WorkOrders = React.lazy(() => import('./pages/WorkOrders'));
const BookAppointment = React.lazy(() => import('./pages/BookAppointment'));
const AppointmentsList = React.lazy(() => import('./pages/AppointmentsList'));
const FinanceDashboard = React.lazy(() => import('./pages/FinanceDashboard'));
const TeamManager = React.lazy(() => import('./pages/TeamManager'));

const PageLoading = () => <div className="loading-state">Cargando...</div>;

const NotificationsPanel = ({ socket }) => {
  const navigate = useNavigate();
  const [notifications, setNotifications] = React.useState([]);
  const [isOpen, setIsOpen] = React.useState(false);
  const [unreadCount, setUnreadCount] = React.useState(0);
  const panelRef = React.useRef(null);

  // Últimos turnos cargados (por fecha de creación)
  React.useEffect(() => {
    api.get('/appointments')
      .then(({ data }) => {
        const appts = [...data]
          .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
          .slice(0, 5)
          .map(a => ({
            id: a.id,
            notes: a.notes || 'Revisión técnica',
            address: a.clientAddressStr || a.Client?.address || 'Sin domicilio',
            date: formatDateTime(a.date),
            read: true
          }));
        setNotifications(appts);
      })
      .catch(() => { /* la campana es opcional */ });
  }, []);

  React.useEffect(() => {
    if (!socket) return undefined;
    const handleNewReservation = (data) => {
      setNotifications(prev => [{
        id: data.id,
        notes: data.notes || 'Revisión técnica',
        address: data.clientAddressStr || 'Sin domicilio',
        date: formatDateTime(data.date),
        read: false
      }, ...prev.slice(0, 4)]);
      setUnreadCount(prev => prev + 1);
    };
    socket.on('nueva_reserva', handleNewReservation);
    return () => socket.off('nueva_reserva', handleNewReservation);
  }, [socket]);

  // Cerrar al hacer clic afuera
  React.useEffect(() => {
    if (!isOpen) return undefined;
    const onClick = (e) => { if (panelRef.current && !panelRef.current.contains(e.target)) setIsOpen(false); };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [isOpen]);

  const togglePanel = () => {
    setIsOpen(!isOpen);
    if (!isOpen) {
      setUnreadCount(0);
      setNotifications(prev => prev.map(n => ({ ...n, read: true })));
    }
  };

  return (
    <div style={{ position: 'relative' }} ref={panelRef}>
      <button type="button" onClick={togglePanel} className="icon-btn allow-busy" title="Notificaciones" aria-label="Notificaciones">
        <Bell size={19} />
        {unreadCount > 0 && <span className="icon-btn-badge">{unreadCount}</span>}
      </button>

      {isOpen && (
        <div className="glass-panel animate-fade-in notifications-panel">
          <h4>Últimos turnos cargados</h4>
          {notifications.length === 0 ? (
            <p className="muted-text" style={{ textAlign: 'center', padding: '12px 0' }}>No hay turnos recientes.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              {notifications.map((n, i) => (
                <button
                  type="button"
                  key={`${n.id}-${i}`}
                  className={`notification-item allow-busy ${n.read ? '' : 'unread'}`}
                  onClick={() => { setIsOpen(false); navigate(`/appointments?open=${n.id}`); }}
                >
                  <strong>{n.notes}</strong>
                  <span>📍 {n.address}</span>
                  <span className="notification-date">📅 {n.date}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

// Layout privado. `roles` limita quién puede ver la página; el resto vuelve al panel.
const PrivateLayout = ({ children, roles }) => {
  const { user } = React.useContext(AuthContext);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = React.useState(false);
  const [socket, setSocket] = React.useState(null);
  const isStaff = user && user.role !== 'Client';
  const userId = user?.id;

  React.useEffect(() => {
    // Solo el personal recibe avisos en tiempo real
    if (!isStaff) return undefined;
    // auth como función: cada reconexión usa el token vigente (por ejemplo, después de cambiar la contraseña)
    const s = io(API_HOST, { auth: (cb) => cb({ token: localStorage.getItem('ref_token') }) });
    setSocket(s);

    s.on('nueva_reserva', (data) => {
      toast.info(
        <div>
          <strong>¡Nueva reserva!</strong><br />
          Cliente: {data.clientNameStr || 'Sin nombre'}<br />
          Dir: {data.clientAddressStr || 'Sin dirección'}
          {data.latitude && data.longitude && (
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${data.latitude},${data.longitude}`}
              target="_blank"
              rel="noreferrer"
              style={{ display: 'block', marginTop: '8px', fontWeight: 'bold' }}
            >
              📍 Ver en Google Maps
            </a>
          )}
        </div>,
        { autoClose: 15000, position: 'top-right' }
      );
    });

    return () => s.disconnect();
  }, [isStaff, userId]);

  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/dashboard" replace />;

  return (
    <div className="app-container">
      <Sidebar isMobileOpen={isMobileMenuOpen} closeMobileMenu={() => setIsMobileMenuOpen(false)} />
      <div className="app-main">
        <header className="top-header">
          {/* En escritorio la marca ya está en la barra lateral */}
          <span className="mobile-only"><BrandMark /></span>
          <span className="desktop-only" />
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            {isStaff && <NotificationsPanel socket={socket} />}
            <ThemeToggle />
          </div>
        </header>
        <main className="main-content">
          {/* La barra lateral queda visible mientras se descarga la página */}
          <React.Suspense fallback={<PageLoading />}>{children}</React.Suspense>
        </main>
      </div>
      <MobileBottomNav onMenuClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)} />
    </div>
  );
};

// Si ya hay sesión iniciada, /login y /register llevan directo al panel
const PublicOnly = ({ children }) => {
  const { user } = React.useContext(AuthContext);
  return user ? <Navigate to="/dashboard" replace /> : children;
};

const ADMIN = ['Admin'];
const STAFF = ['Admin', 'Technician'];

const App = () => {
  return (
    <AuthProvider>
      <Router>
        <ToastContainer newestOnTop />
        <ConfirmHost />
        <React.Suspense fallback={<PageLoading />}>
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/login" element={<PublicOnly><Login /></PublicOnly>} />
            <Route path="/register" element={<PublicOnly><Register /></PublicOnly>} />
            <Route path="/reservar" element={<BookAppointment />} />

            <Route path="/dashboard" element={<PrivateLayout><Dashboard /></PrivateLayout>} />
            <Route path="/appointments" element={<PrivateLayout roles={STAFF}><AppointmentsList /></PrivateLayout>} />
            <Route path="/clients" element={<PrivateLayout roles={STAFF}><ClientsBoard /></PrivateLayout>} />
            <Route path="/works" element={<PrivateLayout roles={STAFF}><WorkOrders /></PrivateLayout>} />
            <Route path="/catalog" element={<PrivateLayout><CatalogManager /></PrivateLayout>} />
            <Route path="/finances" element={<PrivateLayout roles={ADMIN}><FinanceDashboard /></PrivateLayout>} />
            <Route path="/team" element={<PrivateLayout roles={ADMIN}><TeamManager /></PrivateLayout>} />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </React.Suspense>
      </Router>
    </AuthProvider>
  );
};

export default App;
