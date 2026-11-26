import React, { useContext } from 'react';
import { NavLink } from 'react-router-dom';
import { LayoutDashboard, Calendar, PackagePlus, Package, Menu } from 'lucide-react';
import { AuthContext } from '../context/authContextValue';

const MobileBottomNav = ({ onMenuClick }) => {
  const { user } = useContext(AuthContext);
  const isClient = user?.role === 'Client';

  const navClass = ({ isActive }) => `bottom-nav-item${isActive ? ' active' : ''}`;

  return (
    <nav className="mobile-bottom-nav" aria-label="Navegación principal">
      <NavLink to="/dashboard" className={navClass}>
        <LayoutDashboard size={22} />
        {isClient ? 'Mis turnos' : 'Inicio'}
      </NavLink>
      {isClient ? (
        <NavLink to="/catalog" className={navClass}>
          <Package size={22} />
          Precios
        </NavLink>
      ) : (
        <>
          <NavLink to="/appointments" className={navClass}>
            <Calendar size={22} />
            Turnos
          </NavLink>
          <NavLink to="/works" className={navClass}>
            <PackagePlus size={22} />
            Órdenes
          </NavLink>
        </>
      )}
      <button type="button" onClick={onMenuClick} className="bottom-nav-item allow-busy">
        <Menu size={22} />
        Más
      </button>
    </nav>
  );
};

export default MobileBottomNav;
