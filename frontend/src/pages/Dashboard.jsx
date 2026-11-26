import React, { useContext } from 'react';
import { AuthContext } from '../context/authContextValue';
import AdminDashboard from './dashboard/AdminDashboard';
import TechDashboard from './dashboard/TechDashboard';
import ClientDashboard from './dashboard/ClientDashboard';

// Cada rol tiene su propio panel de inicio
const Dashboard = () => {
  const { user } = useContext(AuthContext);
  if (user?.role === 'Client') return <ClientDashboard />;
  if (user?.role === 'Technician') return <TechDashboard />;
  return <AdminDashboard />;
};

export default Dashboard;
