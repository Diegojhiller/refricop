import { createContext } from 'react';

// Separado del proveedor para que Vite pueda recargar en caliente AuthContext.jsx
export const AuthContext = createContext(null);
