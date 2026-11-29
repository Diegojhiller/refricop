# Guía de despliegue — Render + Vercel + Clever Cloud

| Parte | Dónde | Qué es |
|---|---|---|
| Base de datos MySQL | **Clever Cloud** (add-on MySQL) | Datos de turnos, órdenes, clientes, etc. |
| API (carpeta `backend/`) | **Render** (Web Service) | Node + Express + Socket.io |
| Web (carpeta `frontend/`) | **Vercel** | React + Vite (PWA) |
| Fotos de las órdenes | **Cloudinary** | El disco de Render se borra en cada deploy |

Orden recomendado: **0 → 1 → 2 → 3 → 4 → 5 → 6**. La URL de Render se necesita en Vercel y la de Vercel en Render, por eso hay un paso para volver a Render al final.

---

## 0. Antes de empezar

1. Verificar que el CI de GitHub (pestaña **Actions**) esté en verde para el último commit de `main`. Render y Vercel despliegan desde `main`.
2. Tener a mano cuentas en Clever Cloud, Render, Vercel y Cloudinary (todas tienen plan gratis). Render y Vercel se pueden crear entrando con GitHub.

---

## 1. Base de datos — Clever Cloud

Si la base ya existe, no hay que crear nada: solo copiar la URI.

1. En la consola de Clever Cloud, abrir el add-on **MySQL**.
2. En **Add-on dashboard / Information**, copiar `MYSQL_ADDON_URI` (formato `mysql://usuario:clave@host:puerto/base`).
3. **Hacer un backup antes de desplegar** (pestaña **Backups** del add-on, o con `mysqldump` usando los datos de la URI).

Al arrancar, la API crea sola las tablas nuevas (`Settings`, `StockRequests`) y agrega la columna `RepairWorks.finishedAt`. No borra ni modifica columnas existentes.

> El plan gratuito de MySQL de Clever Cloud permite muy pocas conexiones simultáneas. Si aparece el error `Too many connections`, cerrá los clientes de MySQL que tengas abiertos (Workbench, phpMyAdmin) o pasá a un plan pago.

---

## 2. Fotos — Cloudinary

1. Crear una cuenta gratuita en https://cloudinary.com
2. En el **Dashboard**, copiar **API environment variable**. Tiene la forma `cloudinary://API_KEY:API_SECRET@CLOUD_NAME`.

Las fotos que ya estaban en `backend/uploads` del servidor viejo no se migran solas. Las nuevas quedan en la carpeta `refricop` de Cloudinary.

---

## 3. API — Render

### Opción rápida: Blueprint (recomendada)

El repositorio trae `render.yaml` con toda la configuración de este paso.

1. **New → Blueprint** → conectar el repositorio `Diegojhiller/refricop`.
2. Render pide las 3 variables marcadas como secretas:
   - `MYSQL_ADDON_URI`: la URI del paso 1.
   - `CLOUDINARY_URL`: la del paso 2.
   - `CORS_ORIGINS`: por ahora poner `https://example.com`; se corrige en el paso 5.
3. `JWT_SECRET` lo genera Render solo. `NODE_ENV` y `TZ` ya vienen cargadas.
4. **Apply**. Seguir con el punto 4 de la opción manual (probar `/api/health`).

### Opción manual

1. **New → Web Service** → conectar el repositorio `Diegojhiller/refricop`.
2. Configuración:

   | Campo | Valor |
   |---|---|
   | Branch | `main` |
   | Root Directory | `backend` |
   | Runtime | Node |
   | Build Command | `npm ci` |
   | Start Command | `npm start` |
   | Health Check Path (en *Advanced*) | `/api/health` |

   La versión de Node la toma de `engines` en `backend/package.json` (22.12 o superior).

3. **Environment Variables**:

   | Variable | Valor |
   |---|---|
   | `NODE_ENV` | `production` |
   | `JWT_SECRET` | generarlo con `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
   | `MYSQL_ADDON_URI` | la URI del paso 1 |
   | `CLOUDINARY_URL` | la del paso 2 |
   | `TZ` | `America/Argentina/Cordoba` |
   | `CORS_ORIGINS` | por ahora dejar vacío; se completa en el paso 5 |

   - **`TZ` es obligatoria**: Render corre en UTC y sin ella "Turnos hoy" y el corte de mes de Finanzas quedan corridos 3 horas.
   - **`PORT` no se carga**: Render la pone solo.
   - **`DB_SYNC_ALTER` no se carga**: tiene que quedar sin definir.

4. **Create Web Service**. Cuando termine, abrir `https://<tu-servicio>.onrender.com/api/health`. Tiene que responder `{"message":"Refricop API Server Running"}`.

> **Plan gratuito de Render**: el servicio se duerme después de un rato sin uso, y la primera visita tarda alrededor de un minuto en despertarlo. Para uso real del taller conviene el plan pago más barato (no se duerme y los avisos en tiempo real no se cortan).

---

## 4. Web — Vercel

1. **Add New → Project** → importar `Diegojhiller/refricop`.
2. Configuración:

   | Campo | Valor |
   |---|---|
   | Root Directory | `frontend` |
   | Framework Preset | Vite |
   | Build Command | `npm run build` |
   | Output Directory | `dist` |

3. **Environment Variables**:

   | Variable | Valor | Ejemplo |
   |---|---|---|
   | `VITE_API_URL` | URL de Render, **sin** `/api` y **sin** barra final | `https://refricop-api.onrender.com` |
   | `VITE_BUSINESS_PHONE` | teléfono visible | `+54 9 351 123-4567` |
   | `VITE_BUSINESS_WHATSAPP` | solo números con código de país | `5493511234567` |
   | `VITE_BUSINESS_EMAIL` | email de contacto | `contacto@refricop.com` |
   | `VITE_BUSINESS_AREA` | zona de cobertura | `Córdoba Capital y Gran Córdoba` |
   | `VITE_BUSINESS_HOURS` | opcional | `Lunes a viernes de 9 a 19 hs` |

   Estas variables quedan dentro del build: **si se cambia alguna, hay que volver a desplegar** (Deployments → ⋯ → Redeploy).

4. **Deploy**. Copiar la URL final (por ejemplo `https://refricop.vercel.app`, o el dominio propio si se configuró uno).

---

## 5. Volver a Render: permitir la web (CORS)

1. En Render → el servicio → **Environment**, cargar:

   | Variable | Valor |
   |---|---|
   | `CORS_ORIGINS` | la URL de Vercel, **sin** barra final, ej. `https://refricop.vercel.app` |

   Si hay más de un dominio (por ejemplo el de Vercel y uno propio), separarlos con coma: `https://refricop.vercel.app,https://www.refricop.com.ar`

2. Guardar: Render vuelve a desplegar solo.

Si queda vacía, en producción **se bloquean todas las peticiones** del navegador.

---

## 6. Después del primer deploy

Se corren **desde tu computadora**, apuntando a la base de producción. En PowerShell:

```powershell
cd backend
$env:MYSQL_ADDON_URI = "mysql://usuario:clave@host:puerto/base"   # la del paso 1

# 1) Crear el primer Admin (el registro público solo crea clientes)
npm run create-user -- --name "Tu Nombre" --email tu@mail.com --password "ClaveSegura123" --role Admin

# 2) Solo si la base ya tenía datos: vincular turnos viejos a fichas de cliente
npm run link-clients -- --dry     # simula y muestra qué haría
npm run link-clients              # lo aplica

Remove-Item Env:MYSQL_ADDON_URI   # no dejar la URI cargada en la terminal
```

3) Auditar quién tiene permisos de personal. El registro público permitía crear Admins antes de la Fase 0. Correr esta consulta en la base:

```sql
SELECT id, name, email, role FROM Users WHERE role IN ('Admin','Technician');
```

Si aparece alguien desconocido, pasarlo a cliente con `UPDATE Users SET role = 'Client' WHERE id = ...;` o borrarlo.

---

## 7. Prueba final

- [ ] La landing carga y muestra teléfono, WhatsApp y zona.
- [ ] Una reserva desde **Pedir turno** aparece en **Turnos** del Admin y suena la campana de avisos.
- [ ] El Admin crea un técnico desde **Equipo** y el técnico puede entrar.
- [ ] El técnico cierra una visita con una foto: la foto se ve en el detalle de la orden y su URL empieza con `https://res.cloudinary.com/`.
- [ ] **Finanzas** y el **Inicio** muestran el mismo "facturado este mes".
- [ ] En el celular se puede instalar como app (menú del navegador → *Instalar*).

---

## Problemas comunes

| Síntoma | Causa probable |
|---|---|
| La web dice "No se pudo conectar con el servidor" | `VITE_API_URL` mal (con `/api` o barra final), o la API dormida en Render (esperar 1 minuto) |
| Error de CORS en la consola del navegador | `CORS_ORIGINS` no coincide exactamente con la URL de Vercel (http/https, barra final, www) |
| La API no arranca: `FATAL: falta la variable de entorno JWT_SECRET` | Falta cargar `JWT_SECRET` en Render |
| La API no arranca: `No se pudo conectar a la base de datos` | `MYSQL_ADDON_URI` mal copiada, o el add-on está pausado |
| Las fotos desaparecen después de un deploy | Falta `CLOUDINARY_URL` en Render |
| "Turnos hoy" o el mes de Finanzas están corridos | Falta `TZ=America/Argentina/Cordoba` en Render |
| Se cambió un dato de contacto y no se ve | Las variables `VITE_*` necesitan un **Redeploy** en Vercel |
