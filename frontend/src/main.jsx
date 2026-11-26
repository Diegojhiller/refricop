import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './styles/ui.css'
import './styles/components.css'
import App from './App.jsx'
import { applyStoredTheme } from './utils/theme'
import { registerSW } from 'virtual:pwa-register'

// Aplicar el tema guardado antes del primer render (evita el parpadeo)
applyStoredTheme()

// Registrar Service Worker para PWA (instalación en celular)
registerSW({ immediate: true })

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
