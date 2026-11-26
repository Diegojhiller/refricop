import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { AuthContext } from '../context/authContextValue';
import { LayoutDashboard, Users, Calendar, LogOut, Package, PackagePlus, DollarSign, X, Snowflake, ShieldCheck, UserCog } from 'lucide-react';
import AccountModal from './account/AccountModal';
import { APP_VERSION } from '../config/business';

const ROLE_LABELS = { Admin: 'Administrador', Technician: 'Técnico', Client: 'Cliente' };

const Sidebar = ({ isMobileOpen, closeMobileMenu }) => {
  const { user, logoutContext } = React.useContext(AuthContext);
  const navigate = useNavigate();
  const role = user?.role;
  const [showAccount, setShowAccount] = React.useState(false);

  const handleLogout = () => {
    logoutContext();
    navigate('/login');
  };

  const navClass = ({ isActive }) => `sidebar-link${isActive ? ' active' : ''}`;

  return (
    <>
      {isMobileOpen && <div className="sidebar-overlay" onClick={closeMobileMenu}></div>}
      <aside className={`glass-panel sidebar ${isMobileOpen ? 'open' : ''}`}>
        <button type="button" className="mobile-close-btn allow-busy" onClick={closeMobileMenu} aria-label="Cerrar menú">
          <X size={24} />
        </button>

        <div className="sidebar-header">
          <div className="brand-mark brand-mark-lg">
            <span className="brand-mark-icon"><Snowflake size={20} color="white" /></span>
            <span className="brand-mark-text">REFRI<span>COP</span></span>
          </div>
          <p className="sidebar-user">
            {user?.name}
            <span>{ROLE_LABELS[role] || role}</span>
          </p>
          <button type="button" className="sidebar-account allow-busy" onClick={() => { setShowAccount(true); closeMobileMenu?.(); }}>
            <UserCog size={14} /> Mi cuenta
          </button>
        </div>

        <nav className="sidebar-nav" onClick={closeMobileMenu}>
          <NavLink to="/dashboard" className={navClass}>
            <LayoutDashboard size={20} />
            {role === 'Client' ? 'Mis turnos' : 'Inicio'}
          </NavLink>

          {role !== 'Client' && (
            <>
              <NavLink to="/appointments" className={navClass}>
                <Calendar size={20} />
                Turnos
              </NavLink>
              <NavLink to="/works" className={navClass}>
                <PackagePlus size={20} />
                Órdenes de trabajo
              </NavLink>
              <NavLink to="/clients" className={navClass}>
                <Users size={20} />
                Clientes
              </NavLink>
            </>
          )}

          {role === 'Admin' && (
            <>
              <NavLink to="/finances" className={navClass}>
                <DollarSign size={20} />
                Finanzas
              </NavLink>
              <NavLink to="/team" className={navClass}>
                <ShieldCheck size={20} />
                Equipo
              </NavLink>
            </>
          )}

          <NavLink to="/catalog" className={navClass}>
            <Package size={20} />
            {role === 'Client' ? 'Precios' : 'Catálogo y stock'}
          </NavLink>
        </nav>

        <button type="button" onClick={handleLogout} className="btn-secondary allow-busy" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
          <LogOut size={18} />
          Cerrar sesión
        </button>
        <p className="sidebar-version">Refricop v{APP_VERSION}</p>
      </aside>
      {showAccount && <AccountModal onClose={() => setShowAccount(false)} />}
    </>
  );
};

export default Sidebar;
