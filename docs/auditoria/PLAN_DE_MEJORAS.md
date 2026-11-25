# Plan de mejoras Refricop — estado y próximos pasos

> Última actualización: 25/11/2026. Documento para retomar el trabajo en la próxima sesión.

## Resumen del estado

| Fase | Tema | Rama | Commit | Estado |
|---|---|---|---|---|
| 0 | Seguridad crítica | `fase-0-seguridad` | `2754f8d` | ✅ Hecha, subida, **PR pendiente de crear/mergear** |
| 2 | Interfaz y experiencia (UX/UI) | `fase-2-ux` (sale de fase 0) | `6f53f6d` | ✅ Hecha, subida, **PR pendiente** |
| 1 | Lógica de negocio | `fase-1-negocio` (sale de fase 2) | `a4e0eee` | ✅ Hecha, subida, **PR pendiente** |
| 3 | Calidad de código y despliegue | — | — | ⏳ **Pendiente (próxima sesión)** |

Las ramas están apiladas: `main` → `fase-0-seguridad` → `fase-2-ux` → `fase-1-negocio`.
**Orden de merge obligatorio: Fase 0 → Fase 2 → Fase 1.**

### PRs (crear a mano: no está instalado `gh`)

- Fase 0: https://github.com/Diegojhiller/refricop/compare/main...fase-0-seguridad
- Fase 2: https://github.com/Diegojhiller/refricop/compare/fase-0-seguridad...fase-2-ux
- Fase 1: https://github.com/Diegojhiller/refricop/compare/fase-2-ux...fase-1-negocio

Si al mergear se borra la rama base, GitHub cambia la base del PR siguiente a `main` solo. Si no se borra, cambiarla a mano.
Opcional: instalar GitHub CLI (`winget install GitHub.cli` y después `gh auth login`) para que los PRs se puedan crear desde la terminal.

---

## Lo que ya se hizo

### Fase 0 — Seguridad
- El registro público siempre crea un **Cliente**. El personal se crea con `POST /api/users` (solo Admin) o con `npm run create-user`.
- **Socket.io** exige JWT; las reservas solo les llegan a los admins y al técnico asignado.
- Permisos por rol en turnos y órdenes: un cliente no puede tocar turnos de otro, un técnico solo opera lo suyo y borrar turnos es solo para Admin.
- Los precios salen del catálogo en el servidor; se controla el stock con bloqueo de fila y no se aceptan montos negativos.
- Validación de todo lo que entra a la API con **zod**, contraseñas de 8+ caracteres, login sin enumeración de emails y **rate limiting** (límite de intentos).
- **helmet**, CORS configurable por `CORS_ORIGINS`, manejador de errores central y subidas limitadas a imágenes de 5 MB.
- `sequelize.sync` ya no altera tablas (salvo `DB_SYNC_ALTER=true`).

### Fase 2 — Interfaz
- Rutas protegidas por rol, toasts y diálogo de confirmación propio (en lugar de `alert`/`confirm`), bloqueo de doble envío y aviso de sesión vencida.
- Celular: se quitó el footer que tapaba la barra inferior y ya no hay desbordes horizontales.
- Modo claro legible y tema recordado entre visitas; badges de estado unificados.
- Turnos con pestañas por estado; agenda del técnico con historial colapsable.
- Landing nueva orientada al cliente; datos de contacto en `frontend/src/config/business.js`.
- Fechas en formato argentino de 24 hs y corrección del día que se corría por la zona horaria.

### Fase 1 — Negocio
- Turnos siempre vinculados a una ficha de cliente (búsqueda por teléfono) + `npm run link-clients` para los datos viejos.
- Un técnico no puede tener dos visitas a menos de 1 hora.
- Órdenes con `finishedAt` (mes de facturación estable): al finalizar, el turno se completa solo; los ítems se pueden editar con ajuste de stock y las fotos se pueden subir después.
- Finanzas unificadas (`backend/src/services/financeService.js`).
- La meta mensual y los pedidos de stock se guardan en la base.
- Editar/borrar clientes, borrar ítems del catálogo, pantalla **Equipo**, bandeja de consultas y moderación de reseñas.
- Migración idempotente (se puede correr varias veces sin efecto extra) en `backend/src/migrations.js`.

---

## Pendiente antes de publicar (lo hace el equipo)

1. Variables del backend: `NODE_ENV=production`, `JWT_SECRET` (48+ caracteres aleatorios), `CORS_ORIGINS` y la base de datos. Ver `backend/.env.example`.
2. Variables del frontend: `VITE_API_URL` y los datos de contacto `VITE_BUSINESS_PHONE`, `VITE_BUSINESS_WHATSAPP`, `VITE_BUSINESS_EMAIL` y `VITE_BUSINESS_AREA`.
3. Crear el primer Admin: `npm run create-user -- --name "..." --email ... --password "..." --role Admin`.
4. Si la base ya tiene datos: `npm run link-clients -- --dry`, revisar y después `npm run link-clients`.
5. Auditar usuarios con privilegios (el agujero del registro existió):
   `SELECT id, name, email, role FROM Users WHERE role IN ('Admin','Technician');`

---

## Fase 3 — Próxima sesión (por orden de prioridad)

### 1. Almacenamiento de fotos (importante para producción)
- Hoy las fotos van a `backend/uploads/`. En Clever Cloud o Render ese disco se borra en cada deploy.
- Opciones: **Cloudinary** (la más simple, tiene plan gratis) o S3 / Cloudflare R2. Cambiar `backend/src/middlewares/upload.js` y `uploadPhotos` en `workController.js`.

### 2. Tests automáticos dentro del repo
- Pasar los scripts de `docs/auditoria/scripts/` a tests reales:
  - Backend: **Vitest + Supertest** con una base MySQL de prueba (o contenedor Docker).
  - Frontend / E2E: **Playwright** (`@playwright/test`).
- Agregar `npm test` y, opcionalmente, GitHub Actions (CI: que los tests corran solos en cada PR).

### 3. Dividir archivos grandes
- `frontend/src/pages/Dashboard.jsx` (~950 líneas, 3 vistas en una) → `AdminDashboard`, `TechDashboard`, `ClientDashboard`.
- `WorkOrders.jsx`, `AppointmentsList.jsx` y `CatalogManager.jsx`: extraer los modales y formularios a componentes.
- `backend/src/controllers/workController.js`: separar en `appointmentController`, `repairWorkController` y `financeController`.
- Reducir los estilos en línea (`style={{...}}`) y pasarlos a clases de `src/styles/ui.css`.

### 4. Errores de lint pendientes (7, todos previos)
- `src/context/AuthContext.jsx:3`: mover `AuthContext` a su propio archivo (requisito de la recarga en caliente de Vite).
- `src/pages/AppointmentsList.jsx:107` y `:153`: `fetchAppointments` usada antes de declararse y una dependencia faltante en `useEffect`.
- `src/pages/ClientsBoard.jsx:21` (`fetchClients` antes de declararse) y `:293` (`index` sin usar).
- `src/pages/WorkOrders.jsx:68`: `fetchWorks` antes de declararse.
- `src/pages/BookAppointment.jsx:159`: variable `error` sin usar.

### 5. Rendimiento y limpieza
- Carga diferida de páginas con `React.lazy` (hoy el bundle es un único archivo de ~1,3 MB).
- Paginación en `GET /appointments`, `/clients` y `/works` (hoy traen todo).
- Borrar `frontend/src/App.css` (no se importa en ningún lado) y los assets sin uso (`react.svg`, `vite.svg`, `hero.png`).
- `frontend/README.md` es el de la plantilla de Vite: reemplazarlo o borrarlo.

### 6. Mejoras menores detectadas
- El técnico todavía puede ver el listado completo de clientes (lo usa el autocompletado). Evaluar si se limita a sus clientes.
- El catálogo no permite editar precio ni stock directamente (solo por pedidos de reposición); falta un formulario de edición para el Admin.
- No hay "olvidé mi contraseña" ni cambio de contraseña desde el perfil.
- Las notificaciones por socket no se reconectan con un token nuevo si la sesión se renueva.

---

## Cómo se probó (para reproducir)

1. Levantar MySQL de XAMPP: `C:\xampp\mysql\bin\mysqld.exe --defaults-file=C:\xampp\mysql\bin\my.ini --standalone`.
2. Crear una base de prueba (por ejemplo `refricop_test`) y el Admin con `npm run create-user` usando las variables `DB_*`.
3. Backend: `JWT_SECRET=... DB_NAME=refricop_test ... node src/index.js`. Frontend: `npx vite build` y después `npx vite preview --port 4173`.
4. Scripts en `docs/auditoria/scripts/`:
   - `seed2.mjs`: carga datos de ejemplo (técnicos, clientes, catálogo, turnos y una orden).
   - `fase0test.mjs`: ataques de seguridad y flujos normales (API).
   - `fase1test.mjs`: reglas de negocio de la Fase 1 (API).
   - `fase2.mjs` y `fase1ui.mjs`: flujos en el navegador con `playwright-core` y Edge.
   - Los `import` de estos scripts apuntan a rutas temporales: ajustarlos al pasarlos a tests reales (Fase 3).
5. El rate limit de login es en memoria: reiniciar el backend entre suites si alguna prueba lo dispara.
