import React, { createContext, useState } from 'react';

export const AuthContext = createContext();

// Lee el vencimiento del JWT (sin verificar la firma; eso lo hace el servidor)
const isTokenExpired = (token) => {
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return !payload.exp || payload.exp * 1000 <= Date.now();
  } catch {
    return true;
  }
};

const loadStoredUser = () => {
  const token = localStorage.getItem('ref_token');
  const storedUser = localStorage.getItem('ref_user');
  if (!token || !storedUser || isTokenExpired(token)) {
    localStorage.removeItem('ref_token');
    localStorage.removeItem('ref_user');
    return null;
  }
  try {
    return JSON.parse(storedUser);
  } catch {
    return null;
  }
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(loadStoredUser);

  const loginContext = (userData, token) => {
    localStorage.setItem('ref_token', token);
    localStorage.setItem('ref_user', JSON.stringify(userData));
    setUser(userData);
  };

  const logoutContext = () => {
    localStorage.removeItem('ref_token');
    localStorage.removeItem('ref_user');
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loginContext, logoutContext, loading: false }}>
      {children}
    </AuthContext.Provider>
  );
};
