# Refricop

Gestión de un servicio técnico a domicilio de aires acondicionados y lavarropas: turnos, órdenes de trabajo, clientes, catálogo/stock y caja.

- **backend/**: API Node.js + Express 5 + Sequelize (MySQL) + Socket.io
- **frontend/**: React 19 + Vite (PWA, empaquetable con Capacitor)

Roles: **Admin** (todo), **Técnico** (sus turnos y órdenes), **Cliente** (sus turnos, reseñas y precios).

## Puesta en marcha (desarrollo)

```bash
# Backend
cd backend
cp .env.example .env          # completar DB_* y JWT_SECRET
npm install
npm run create-user -- --name "Tu Nombre" --email tu@mail.com --password "ClaveSegura123" --role Admin
npm run dev                   # http://localhost:5000

# Frontend
cd frontend
npm install
npm run dev                   # http://localhost:5173
```

## Scripts del backend

| Script | Qué hace |
|---|---|
| `npm start` / `npm run dev` | Inicia la API (aplica migraciones pendientes al arrancar) |
| `npm run create-user -- ...` | Crea o actualiza un Admin/Técnico desde la terminal |
| `npm run link-clients` | Vincula turnos viejos sin ficha de cliente (agregar `-- --dry` para simular) |
| `npm test` | Corre los tests de la API (ver **Tests**) |

## Tests

Requieren MySQL levantado. Usan la base `refricop_test`, que **se borra y se recrea** en cada corrida. Se puede cambiar con `TEST_DB_NAME` (tiene que terminar en `_test`), `TEST_DB_USER`, `TEST_DB_PASS`, `TEST_DB_HOST` y `TEST_DB_PORT`.

```bash
cd backend && npm test             # API: seguridad, reglas de negocio, fotos, socket y rate limit (Vitest + Supertest)
cd frontend && npm run lint
cd frontend && npm run test:e2e    # Navegador (Playwright): levanta la API y el frontend solos
```

En Windows los tests E2E usan el Edge instalado. En GitHub Actions (`.github/workflows/ci.yml`) todo corre solo en cada PR, con MySQL en un contenedor.

## Checklist antes de desplegar

Guía paso a paso para Render + Vercel + Clever Cloud: [`docs/DESPLIEGUE.md`](docs/DESPLIEGUE.md).

1. **Backend**: configurar `NODE_ENV=production`, `JWT_SECRET` (48+ caracteres aleatorios), `CORS_ORIGINS` (URL del frontend) y la base (`MYSQL_ADDON_URI` o `DB_*`). Ver `backend/.env.example`.
2. **Frontend**: `VITE_API_URL` con la URL pública de la API y los datos de contacto `VITE_BUSINESS_PHONE`, `VITE_BUSINESS_WHATSAPP`, `VITE_BUSINESS_EMAIL`, `VITE_BUSINESS_AREA` (o editar `frontend/src/config/business.js`).
3. Crear el primer Admin con `npm run create-user` (el registro público solo crea clientes). El resto del equipo se da de alta desde **Equipo** en el panel.
4. Si la base ya tenía datos: correr `npm run link-clients -- --dry`, revisar y luego `npm run link-clients`.
5. Auditar usuarios con privilegios: `SELECT id, name, email, role FROM Users WHERE role IN ('Admin','Technician');`
6. **Fotos**: definir `CLOUDINARY_URL` (Cloudinary tiene plan gratis). Sin esa variable se guardan en `backend/uploads/`, que en Clever Cloud o Render se borra en cada deploy.

## Reglas de negocio importantes

- **Facturación**: una orden se factura en el mes de su `finishedAt` (cuando pasa a *Finalizado*). Dashboard y Finanzas usan la misma función (`backend/src/services/financeService.js`).
- Al finalizar una orden, su turno pasa a *Completado* automáticamente.
- Los precios de los ítems salen del catálogo; solo un Admin puede aplicar otro precio. El stock se descuenta y se devuelve al editar ítems.
- Un técnico no puede tener dos visitas activas a menos de 1 hora.
- Toda reserva queda vinculada a una ficha de cliente (se busca por teléfono o se crea).
- Un técnico solo ve a los clientes que tuvieron turnos con él.
- **Contraseñas**: cada usuario la cambia desde *Mi cuenta*. Si alguien la olvida, el Admin le genera una temporal (desde **Equipo** o la ficha del cliente). Cambiarla o resetearla cierra las sesiones abiertas de esa cuenta.
