// Vincula los turnos viejos que quedaron sin ficha de cliente (cargados con nombre/teléfono sueltos).
// Busca el cliente por teléfono y, si no existe, crea la ficha. Se puede correr varias veces.
// Uso:  npm run link-clients            (aplica los cambios)
//       npm run link-clients -- --dry   (solo muestra qué haría)
import { Op } from 'sequelize';
import { sequelize, Appointment } from '../models/index.js';
import { findOrCreateClient } from '../services/clientService.js';

const dryRun = process.argv.includes('--dry');

try {
  await sequelize.authenticate();
  const orphans = await Appointment.findAll({
    where: { clientId: null, clientNameStr: { [Op.ne]: null } },
    order: [['date', 'ASC']]
  });
  console.log(`Turnos sin ficha de cliente: ${orphans.length}${dryRun ? ' (simulación, no se guarda nada)' : ''}`);

  let created = 0, linked = 0;
  for (const appt of orphans) {
    if (dryRun) {
      console.log(`  #${appt.id} ${appt.clientNameStr} (${appt.clientPhoneStr || 'sin teléfono'})`);
      continue;
    }
    await sequelize.transaction(async (transaction) => {
      const { client, created: isNew } = await findOrCreateClient({
        name: appt.clientNameStr,
        phone: appt.clientPhoneStr,
        address: appt.clientAddressStr
      }, { transaction });
      appt.clientId = client.id;
      await appt.save({ transaction });
      if (isNew) created++;
      linked++;
    });
  }
  if (!dryRun) console.log(`Listo: ${linked} turnos vinculados, ${created} fichas de cliente nuevas.`);
} catch (err) {
  console.error('Error:', err.message);
  process.exitCode = 1;
} finally {
  await sequelize.close();
}
