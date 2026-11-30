# Plan de mejoras Refricop — estado y próximos pasos

> Última actualización: 29/11/2026. Documento para retomar el trabajo en la próxima sesión.

## Resumen del estado

| Fase | Tema | Rama | Commit | Estado |
|---|---|---|---|---|
| 0 | Seguridad crítica | `fase-0-seguridad` | `2754f8d` | ✅ Hecha, subida, **mergeada en main** |
| 2 | Interfaz y experiencia (UX/UI) | `fase-2-ux` (sale de fase 0) | `6f53f6d` | ✅ Hecha, subida, **mergeada en main** |
| 1 | Lógica de negocio | `fase-1-negocio` (sale de fase 2) | `a4e0eee` | ✅ Hecha, subida, **mergeada en main** |
| 3 | Calidad de código y despliegue | `fase-3-calidad` (sale de fase 1) | `df92bdf` | ✅ Hecha, subida, **mergeada en main** |
| 4 | Cuentas, contraseñas y pantallas restantes | `fase-4-mejoras` (sale de fase 3) | `5af3acc` | ✅ Hecha, subida, **mergeada en main** |
| — | Despliegue | — | — | ⏳ **Pospuesto** (guía lista en `docs/DESPLIEGUE.md`) |

Todas las fases se mergearon en `main` el 26/11/2026 (fast-forward a `5af3acc`). Las ramas `fase-*` quedan como historial.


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

### Fase 3 — Calidad de código y despliegue
- **Código muerto eliminado**: assets de la plantilla de Vite (`App.css`, `hero.png`, `react.svg`, `vite.svg`, `favicon.svg`, `icons.svg`), `frontend/README.md` de la plantilla, endpoints que el frontend nunca llamaba (`GET /finances/transactions` y `GET /settings/monthly-goal`: esos datos ya vienen en `GET /finances`), clases CSS e imports sin uso, y el doble redondeo del total en `createRepairWork`.
- **Fotos**: `backend/src/services/photoStorage.js`. Con `CLOUDINARY_URL` se suben a Cloudinary; si no, van a `backend/uploads`. Las fotos se guardan recién después de validar permisos (antes quedaban en disco y había que borrarlas) y se borran al eliminar el turno.
- **Tests**: `backend/tests` (Vitest + Supertest, 52 tests sobre `refricop_test`) y `frontend/e2e` (Playwright, 11 tests de escritorio y celular). CI en `.github/workflows/ci.yml`. Reemplazan a los scripts de `docs/auditoria/scripts/`, que se borraron.
- **Archivos divididos**:
  - `Dashboard.jsx` → `pages/dashboard/` (`AdminDashboard`, `TechDashboard`, `ClientDashboard`, `CloseServiceForm`, `ClientModals`).
  - `WorkOrders.jsx` → `pages/work-orders/`.
  - `AppointmentsList.jsx` → `pages/appointments/`.
  - `CatalogManager.jsx` → `pages/catalog/`.
  - Componentes compartidos de órdenes en `components/work/` (`ItemPicker`, `PhotoPicker`, `EquipmentTypeSelect`, `WorkItemsEditor`).
  - Backend: `workController.js` → `appointmentController`, `repairWorkController`, `financeController` y `queryController` (+ `utils/roles.js`). `src/app.js` arma la app sin abrir el puerto (lo usan los tests).
  - Estilos en línea de esas pantallas pasados a `src/styles/components.css`.
- **Lint**: 0 errores (se arreglaron los 7 que había). `AuthContext` se movió a `context/authContextValue.js`.
- **Rendimiento**: páginas con `React.lazy` y jsPDF cargado recién al descargar un PDF. El bundle inicial pasó de ~1,3 MB a ~250 KB.
- **Catálogo**: el Admin ya puede editar nombre, precio, categoría y stock desde el detalle del ítem.
- `engines` (Node 22.12+) en los dos `package.json` y guía de despliegue en `docs/DESPLIEGUE.md`.

### Fase 4 — Cuentas, contraseñas y pantallas restantes
- **Mi cuenta**: cualquier usuario cambia su contraseña desde la barra lateral (`PUT /api/auth/password`). Se cierran sus otras sesiones y este dispositivo recibe un token nuevo.
- **Olvidé mi contraseña (sin email, decisión del 26/11/2026)**: el Admin genera una contraseña temporal desde **Equipo** (personal) o desde la ficha del cliente (clientes con cuenta), con `POST /api/users/:id/reset-password`, y la manda por WhatsApp. El login muestra cómo pedirla.
- **Sesiones validadas contra la base** (`middlewares/auth.js`): un token deja de valer si la contraseña cambió después de emitirlo (`Users.passwordChangedAt`, con migración), si el usuario se borró, o si le cambiaron el rol (rige en la siguiente petición).
- **Técnico ve solo sus clientes (decisión del 26/11/2026)**: `GET /clients` filtra por sus turnos, solo edita esos clientes y no da de alta clientes sueltos (los carga al agendar; se vinculan por teléfono).
- **Socket**: toma el token vigente en cada reconexión.
- `FinanceDashboard.jsx` → `pages/finances/` y `ClientsBoard.jsx` → `pages/clients/`, sin estilos en línea repetidos.
- **Bug corregido**: el diálogo de confirmación quedaba detrás de otros modales.
- Tests: 62 de la API y 14 E2E. Versión de la app: 1.4.0.

### Preparación del despliegue (29/11/2026)
- **Dependencias**: `npm audit fix` en backend y frontend (el frontend queda sin vulnerabilidades) y **zod 3 → 4** en el backend (vulnerabilidad alta de zod 3). Mensajes de validación por defecto en español (`z.config(z.locales.es())`). La edición parcial del catálogo ya no aplica los valores por defecto (en zod 4 `.partial()` los aplicaba y habría pisado categoría y stock), con test.
- Queda 1 aviso moderado de `uuid` dentro de Sequelize 6: solo afecta a uuid v3/v5/v6 con buffer, que Sequelize no usa.
- `render.yaml` (Blueprint de Render) y guía actualizada. Tests: 63 de la API y 14 E2E.
- **Base de datos: MySQL (Clever Cloud) → PostgreSQL (Supabase)**, decisión del 29/11/2026 (la base vieja solo tenía datos de prueba y el plan gratis de Clever Cloud admite muy pocas conexiones). La API usa `DATABASE_URL` (Session pooler de Supabase, con SSL automático) o `DB_*` en local. Tests y CI corren sobre PostgreSQL 17.

---

## Pendiente antes de publicar (lo hace el equipo)

1. Variables del backend: `NODE_ENV=production`, `JWT_SECRET` (48+ caracteres aleatorios), `CORS_ORIGINS` y la base de datos. Ver `backend/.env.example`.
2. Variables del frontend: `VITE_API_URL` y los datos de contacto `VITE_BUSINESS_PHONE`, `VITE_BUSINESS_WHATSAPP`, `VITE_BUSINESS_EMAIL` y `VITE_BUSINESS_AREA`.
3. Crear el primer Admin: `npm run create-user -- --name "..." --email ... --password "..." --role Admin`.
4. Si la base ya tiene datos: `npm run link-clients -- --dry`, revisar y después `npm run link-clients`.
5. Auditar usuarios con privilegios (el agujero del registro existió):
   `SELECT id, name, email, role FROM Users WHERE role IN ('Admin','Technician');`

6. Cargar `DATABASE_URL` (Supabase), `CLOUDINARY_URL` y `TZ=America/Argentina/Cordoba` en el hosting. Paso a paso en `docs/DESPLIEGUE.md`.

---

## Próximos pasos

### Estado del despliegue (29/11/2026, para retomar)

Hecho:
- **PR #2** (rama `supabase`, incluye el PR #1): zod 4 + Blueprint de Render + MySQL → PostgreSQL. CI en verde. **Falta mergearlo a `main`** (lo hace el equipo desde GitHub).
- **Vercel** (proyecto `chuave/frontend`): nunca había desplegado bien porque el Root Directory era `.`; se cambió a `frontend` y Node 22.x. El build ya funciona. URL de producción: `https://frontend-topaz-ten-24.vercel.app`. La variable `VITE_API_URL` existe pero tiene un valor viejo de julio.
- **Supabase**: proyecto `refricop` creado en sa-east-1 (São Paulo). Session pooler: host `aws-0-sa-east-1.pooler.supabase.com`, puerto 5432, base `postgres`, usuario `postgres.ypdwdutlnrbpsyyrdocc`.

Pendiente, en orden:
1. Mergear el PR #2 en `main`.
2. Render: entrar con GitHub → **New → Blueprint** → repo `refricop`. Cargar `DATABASE_URL` (Session pooler con la contraseña de la base), `CORS_ORIGINS=https://frontend-topaz-ten-24.vercel.app` y `CLOUDINARY_URL` (puede quedar vacía al principio).
3. Con la URL de Render: actualizar `VITE_API_URL` en Vercel (producción y preview) y redeployar.
4. Crear el primer Admin (`npm run create-user` con `DATABASE_URL` apuntando a Supabase) y hacer la prueba final de `docs/DESPLIEGUE.md`.
5. Más adelante: cuenta de Cloudinary y cargar `CLOUDINARY_URL` en Render.

### Ideas para más adelante (no bloquean)
- **Paginación** de `/appointments`, `/clients` y `/works`: el frontend hoy usa las listas completas (autocompletado, contadores). Conviene cuando haya varios miles de registros, junto con búsqueda del lado del servidor.
- **Recuperación por email**: si se contrata un servicio de correo (Resend, Brevo), sumar el link de "olvidé mi contraseña" automático.
- **Forzar el cambio de la contraseña temporal** en el primer ingreso (hoy se recomienda, no se obliga).

---

## Cómo probar

Con PostgreSQL 17 levantado en la PC (usuario `postgres`, clave `postgres`, puerto 5432; se instala con `winget install PostgreSQL.PostgreSQL.17`):

```bash
cd backend && npm test            # 63 tests de la API
cd frontend && npm run lint
cd frontend && npm run test:e2e   # 14 tests en el navegador (Edge)
```

Los dos usan la base `refricop_test`, que se borra en cada corrida. `backend/tests/e2e-server.js` carga los datos de ejemplo para los E2E.
