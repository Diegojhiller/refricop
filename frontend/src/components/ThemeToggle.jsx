import React from 'react';
import { Sun, Moon } from 'lucide-react';
import { saveTheme } from '../utils/theme';

const ThemeToggle = ({ className = '', style }) => {
  const [isLight, setIsLight] = React.useState(() => document.documentElement.classList.contains('light-theme'));

  const toggleTheme = () => {
    const newVal = !isLight;
    setIsLight(newVal);
    document.documentElement.classList.toggle('light-theme', newVal);
    saveTheme(newVal);
  };

  return (
    <button
      type="button"
      onClick={toggleTheme}
      className={`icon-btn allow-busy ${className}`}
      style={style}
      title={isLight ? 'Cambiar a modo oscuro' : 'Cambiar a modo claro'}
      aria-label={isLight ? 'Cambiar a modo oscuro' : 'Cambiar a modo claro'}
    >
      {isLight ? <Moon size={20} /> : <Sun size={20} color="var(--warning)" />}
    </button>
  );
};

export default ThemeToggle;
