import { io } from './app/frontend/node_modules/socket.io-client/build/esm-debug/index.js';
const B = 'http://localhost:5000/api';
const j = async (m, p, body, t) => { const r = await fetch(B + p, { method: m, headers: { 'Content-Type': 'application/json', ...(t ? { Authorization: 'Bearer ' + t } : {}) }, body: body ? JSON.stringify(body) : undefined }); let d; try { d = await r.json(); } catch { d = null; } return [r.status, d]; };
let pass = 0, fail = 0;
const check = (name, ok, info = '') => { ok ? pass++ : fail++; console.log(`${ok ? 'OK  ' : 'FAIL'} ${name}${ok ? '' : '  -> ' + JSON.stringify(info).slice(0, 220)}`); };
const login = async e => (await j('POST', '/auth/login', { email: e, password: 'Prueba123' }))[1];
const A = (await login('admin@refri.test')).token;
const fut = (d = 1, h = 10) => { const x = new Date(); x.setDate(x.getDate() + d); x.setHours(h, 0, 0, 0); return x.toISOString(); };

console.log('--- ATAQUES (deben fallar) ---');
let r = await j('POST', '/auth/register', { name: 'Hacker', email: 'h@x.com', password: 'Prueba123', role: 'Admin' });
const hk = await login('h@x.com'); check('1. Registro con role=Admin crea solo Cliente', r[0] === 201 && hk.user.role === 'Client', hk.user);
r = await j('POST', '/users', { name: 'Tec Uno', email: 't1@x.com', password: 'Prueba123', role: 'Technician' }, A); check('   Admin crea tecnico por /users', r[0] === 201, r);
await j('POST', '/users', { name: 'Tec Dos', email: 't2@x.com', password: 'Prueba123', role: 'Technician' }, A);
r = await j('POST', '/users', { name: 'X', email: 'x2@x.com', password: 'Prueba123', role: 'Admin' }, hk.token); check('   Cliente NO puede crear personal', r[0] === 403, r);
await j('POST', '/auth/register', { name: 'Cliente A', email: 'ca@x.com', password: 'Prueba123', phone: '3511111111', address: 'Calle A 1' });
await j('POST', '/auth/register', { name: 'Cliente B', email: 'cb@x.com', password: 'Prueba123', phone: '3512222222', address: 'Calle B 2' });
const T1 = await login('t1@x.com'), T2 = await login('t2@x.com'), CA = await login('ca@x.com'), CB = await login('cb@x.com');

r = await j('POST', '/auth/login', { email: 'nadie@x.com', password: 'Prueba123' });
const r2 = await j('POST', '/auth/login', { email: 'ca@x.com', password: 'Incorrecta1' });
check('8. Login: mismo mensaje exista o no el email', r[0] === 401 && r2[0] === 401 && r[1].message === r2[1].message, [r, r2]);
r = await j('POST', '/auth/register', { name: 'Corto', email: 'c@x.com', password: '1' }); check('8. Contrasena de 1 caracter rechazada', r[0] === 400, r);

const [, apA] = await j('POST', '/appointments', { date: fut(), notes: 'Lavarropas' }, CA.token);
const [, apB] = await j('POST', '/appointments', { date: fut(), notes: 'Split' }, CB.token);
r = await j('PUT', '/appointments/' + apA.id, { clientId: CB.user.clientId }, CA.token); check('3. Cliente NO puede pasar su turno a otro cliente', r[0] === 403, r);
r = await j('PUT', '/appointments/' + apA.id, { technicianId: T1.user.id }, CA.token); check('3. Cliente NO puede asignarse tecnico', r[0] === 403, r);
r = await j('PUT', '/appointments/' + apA.id, { status: 'Completado' }, CA.token); check('3. Cliente NO puede marcar Completado', r[0] === 403, r);
r = await j('PUT', '/appointments/' + apB.id, { status: 'Cancelado' }, CA.token); check('3. Cliente NO puede tocar turno ajeno', r[0] === 403, r);

const [, apT1] = await j('POST', '/appointments', { date: fut(), notes: 'Split no enfria', clientId: CA.user.clientId, technicianId: T1.user.id }, A);
r = await j('PUT', '/appointments/' + apT1.id, { status: 'Completado', notes: 'hack' }, T2.token); check('4. Tecnico 2 NO edita turno del tecnico 1', r[0] === 403, r);
r = await j('DELETE', '/appointments/' + apT1.id, null, T1.token); check('4. Tecnico NO puede borrar turnos (solo Admin)', r[0] === 403, r);
r = await j('PUT', '/appointments/' + apT1.id, { technicianId: T2.user.id }, T1.token); check('4. Tecnico NO puede reasignar tecnico', r[0] === 403, r);
r = await j('GET', '/appointments', null, T2.token); check('4. Tecnico 2 no ve turnos del tecnico 1', r[1].every(a => a.technicianId === T2.user.id), r[1].length);

r = await j('POST', '/appointments/book', { date: fut(2), clientName: 'Spam', clientPhone: '3513333333', clientAddress: 'Calle 3', technicianId: T1.user.id, status: 'Confirmado' });
check('5. Reserva publica ignora tecnico y queda Solicitado', r[0] === 201 && r[1].status === 'Solicitado', r);
r = await j('POST', '/appointments/book', { date: 'no-es-fecha' }); check('5. Reserva publica sin datos / fecha invalida rechazada', r[0] === 400, r);
r = await j('POST', '/appointments/book', { date: '2020-01-01T10:00:00Z', clientName: 'Pasado', clientPhone: '3513333333', clientAddress: 'Calle 3' }); check('5. Reserva en el pasado rechazada', r[0] === 400, r);
r = await j('POST', '/queries', { name: 'x', message: 'hola que tal', read: true }); const [, qs] = await j('GET', '/queries', null, A);
check('10. Consulta publica no puede inyectar read=true', r[0] === 201 && qs[0].read === false, qs[0]);

const [, cat] = await j('POST', '/catalog', { name: 'Capacitor', defaultPrice: 5000, category: 'Aire Split', stock: 3 }, A);
const [, mo] = await j('POST', '/catalog', { name: 'Mano de obra', defaultPrice: 15000, category: 'General' }, A);
r = await j('POST', '/works', { appointmentId: apT1.id, equipmentType: 'Aire Split', status: 'Finalizado', items: [{ serviceCatalogId: cat.id, quantity: 5 }] }, T1.token);
check('6. Orden sin stock suficiente rechazada', r[0] === 400 && /Stock insuficiente/.test(r[1].message), r);
r = await j('POST', '/works', { appointmentId: apT1.id, equipmentType: 'Aire Split', status: 'Finalizado', items: [{ serviceCatalogId: cat.id, quantity: 1, priceApplied: -1000 }] }, T1.token);
check('6. Precio negativo rechazado', r[0] === 400, r);
r = await j('POST', '/works', { appointmentId: apT1.id, equipmentType: 'Aire Split', status: 'Finalizado', items: [{ serviceCatalogId: cat.id, quantity: 2, priceApplied: 1 }, { serviceCatalogId: mo.id, quantity: 1 }] }, T1.token);
check('6. Tecnico manda precio $1 -> servidor usa precio de catalogo (25.000)', r[0] === 201 && Number(r[1].totalCost) === 25000, r);
const work1 = r[1];
const stock = (await j('GET', '/catalog', null, A))[1].find(c => c.id === cat.id).stock; check('6. Stock descontado correctamente (3-2=1)', stock === 1, stock);
r = await j('POST', '/works', { appointmentId: apT1.id, equipmentType: 'Aire Split', items: [] }, A); check('12. Segunda orden para el mismo turno rechazada', r[0] === 409, r);
r = await j('POST', '/works', { appointmentId: apA.id, equipmentType: 'Aire Split', items: [] }, T2.token); check('4. Tecnico NO crea orden en turno ajeno', r[0] === 403, r);
r = await j('GET', '/works', null, T2.token); check('13. Tecnico 2 no ve ordenes ajenas', r[1].length === 0, r[1].length);
r = await j('PUT', '/works/' + work1.id, { totalCost: 1 }, T1.token); check('6. Tecnico NO puede cambiar el costo total', r[0] === 403, r);
r = await j('PUT', '/works/' + work1.id, { totalCost: 25000, diagnosis: 'Capacitor cambiado' }, T1.token); check('   Tecnico SI edita diagnostico reenviando el mismo costo', r[0] === 200, r);
r = await j('PUT', '/works/' + work1.id, { totalCost: -5 }, A); check('6. Costo negativo rechazado incluso para Admin', r[0] === 400, r);
r = await j('POST', '/finances/transactions', { description: 'x', amount: -100, type: 'Ingreso' }, A); check('   Movimiento de caja negativo rechazado', r[0] === 400, r);

await j('PUT', '/appointments/' + apT1.id, { status: 'Completado' }, T1.token);
r = await j('POST', '/reviews', { rating: 5, comment: 'Excelente', appointmentId: apT1.id }, CA.token); check('   Primera resena OK', r[0] === 201, r);
r = await j('POST', '/reviews', { rating: 1, comment: 'spam', appointmentId: apT1.id }, CA.token); check('7. Segunda resena del mismo turno rechazada', r[0] === 409, r);
r = await j('POST', '/reviews', { rating: 1, comment: 'sin turno' }, CA.token); check('7. Resena sin turno rechazada', r[0] === 400, r);
r = await j('POST', '/reviews', { rating: 9, appointmentId: apT1.id }, CA.token); check('7. Rating fuera de 1-5 rechazado', r[0] === 400, r);
r = await j('GET', '/reviews'); check('   Resenas publicas no exponen clientId', r[1].length === 1 && r[1][0].clientId === undefined, r[1][0]);
r = await j('GET', '/appointments', null, CA.token); check('   Cliente ve su resena en el turno (para ocultar el boton)', r[1].find(a => a.id === apT1.id)?.Review?.rating === 5, r[1]);

r = await j('POST', '/auth/register', { name: 'z' }); check('10. Error de validacion no filtra internos (400, no 500)', r[0] === 400 && !JSON.stringify(r[1]).includes('stack'), r);
r = await j('POST', '/auth/login', { email: { a: 1 }, password: 'x' }); check('10. Payload raro en login -> 400 limpio', r[0] === 400, r);
const raw = await fetch(B + '/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{malformado' }); check('10. JSON malformado -> 400', raw.status === 400, raw.status);
const h = await fetch('http://localhost:5000/api/health'); check('10. Helmet activo y sin x-powered-by', h.headers.get('x-content-type-options') === 'nosniff' && !h.headers.get('x-powered-by'), [...h.headers.keys()]);

const fd = new FormData(); fd.append('repairWorkId', String(work1.id)); fd.append('photos', new Blob(['<script>alert(1)</script>'], { type: 'text/html' }), 'x.html');
let pr = await fetch(B + '/works/photos', { method: 'POST', headers: { Authorization: 'Bearer ' + T1.token }, body: fd }); check('10. Subida de archivo no-imagen rechazada', pr.status === 400, await pr.json());
const png = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='), c => c.charCodeAt(0));
const fd2 = new FormData(); fd2.append('repairWorkId', String(work1.id)); fd2.append('photos', new Blob([png], { type: 'image/png' }), 'foto.png');
pr = await fetch(B + '/works/photos', { method: 'POST', headers: { Authorization: 'Bearer ' + T2.token }, body: fd2 }); check('4. Tecnico 2 NO sube fotos a orden ajena', pr.status === 403, pr.status);
const fd3 = new FormData(); fd3.append('repairWorkId', String(work1.id)); fd3.append('photos', new Blob([png], { type: 'image/png' }), 'foto.png');
pr = await fetch(B + '/works/photos', { method: 'POST', headers: { Authorization: 'Bearer ' + T1.token }, body: fd3 }); const pj = await pr.json();
check('   Tecnico asignado SI sube foto PNG', pr.status === 201, pj);
const img = await fetch('http://localhost:5000' + pj.photos[0].url); check('   La foto se sirve correctamente', img.status === 200 && img.headers.get('content-type') === 'image/png', img.status);

const sockets = async (tok) => { const s = io('http://localhost:5000', { auth: { token: tok }, reconnection: false }); const got = []; s.on('nueva_reserva', d => got.push(d)); const ok = await new Promise(res => { s.on('connect', () => res(true)); s.on('connect_error', () => res(false)); }); return { s, got, ok }; };
const anon = await sockets(undefined), adm = await sockets(A), t1 = await sockets(T1.token), t2 = await sockets(T2.token), cli = await sockets(CB.token);
check('2. Socket anonimo (sin token) rechazado', anon.ok === false);
await j('POST', '/appointments/book', { date: fut(3), clientName: 'Juana Perez', clientPhone: '3515551234', clientAddress: 'Av. Siempreviva 742', latitude: -31.4, longitude: -64.18 });
await j('POST', '/appointments', { date: fut(4), notes: 'para t1', clientId: CA.user.clientId, technicianId: T1.user.id }, A);
await new Promise(res => setTimeout(res, 600));
check('2. Admin recibe ambas reservas', adm.got.length === 2, adm.got.length);
check('2. Tecnico 1 recibe SOLO la suya', t1.got.length === 1 && t1.got[0].notes === 'para t1', t1.got);
check('2. Tecnico 2 no recibe nada', t2.got.length === 0, t2.got);
check('2. Cliente no recibe datos de otros', cli.got.length === 0, cli.got);
[adm, t1, t2, cli].forEach(x => x.s.close());

console.log('--- FLUJOS NORMALES (deben funcionar) ---');
r = await j('PUT', '/appointments/' + apA.id, { status: 'Cancelado' }, CA.token); check('Cliente cancela su turno Solicitado', r[0] === 200 && r[1].status === 'Cancelado', r);
r = await j('POST', '/appointments', { date: fut(5), notes: 'Manual admin', clientId: CB.user.clientId, technicianId: T2.user.id }, A); check('Admin agenda manual con cliente registrado -> Confirmado y vinculado', r[0] === 201 && r[1].status === 'Confirmado' && r[1].clientId === CB.user.clientId, r);
const apT2 = r[1];
r = await j('PUT', '/appointments/' + apT2.id, { status: 'En Curso', notes: 'Manual admin' }, T2.token); check('Tecnico inicia servicio de su turno', r[0] === 200, r);
r = await j('PUT', '/appointments/' + apT2.id, { date: fut(9) }, A); check('Admin reprograma turno', r[0] === 200, r);
r = await j('DELETE', '/appointments/' + apA.id, null, A); check('Admin borra turno', r[0] === 200, r);
r = await j('GET', '/dashboard/stats', null, A); check('Admin ve estadisticas', r[0] === 200, r[0]);
r = await j('GET', '/finances', null, A); check('Admin ve finanzas (total 25.000)', r[0] === 200 && r[1].totalHistorico === 25000, r[1]?.totalHistorico);
r = await j('GET', '/finances', null, T1.token); check('Tecnico NO ve finanzas (403)', r[0] === 403, r);
r = await j('POST', '/clients', { name: 'Nuevo', phone: '3519999999', address: 'Calle 9', email: '', userId: 1 }, A); check('Alta de cliente ignora userId inyectado', r[0] === 201 && r[1].userId == null, r);
r = await j('GET', '/nope'); check('Ruta inexistente -> 404 JSON', r[0] === 404, r);

console.log('--- RATE LIMIT ---');
let last; for (let i = 0; i < 12; i++) last = await j('POST', '/auth/login', { email: 'ca@x.com', password: 'MalaClave' + i });
check('9. Fuerza bruta en login bloqueada (429)', last[0] === 429, last);

console.log(`\nResultado: ${pass} OK, ${fail} fallidos`);
process.exit(0);
