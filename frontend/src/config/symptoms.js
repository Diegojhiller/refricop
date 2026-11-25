// Lista ÚNICA de síntomas/fallas. La usan la reserva web, el panel del cliente y el agendado interno.
// Solo incluye los equipos que el taller atiende (los mismos tipos que tiene la orden de trabajo).
export const SYMPTOM_GROUPS = [
  {
    label: 'Aire acondicionado split',
    equipmentType: 'Aire Split',
    options: [
      'Split no enfría / no calienta',
      'Split pierde agua (gotea por dentro)',
      'Split no enciende / no responde',
      'Split hace un ruido extraño o vibra',
      'Split larga olor desagradable',
      'Split se apaga solo al poco tiempo',
      'Split: ventilador exterior no gira',
      'Split: mantenimiento / limpieza preventiva'
    ]
  },
  {
    label: 'Aire acondicionado de ventana',
    equipmentType: 'Aire Ventana',
    options: [
      'Aire de ventana no enfría / motor no arranca',
      'Aire de ventana hace ruido excesivo o vibra',
      'Aire de ventana congela el radiador (forma hielo)',
      'Aire de ventana tira agua hacia adentro'
    ]
  },
  {
    label: 'Lavarropas carga frontal',
    equipmentType: 'Lavarropas Frontal',
    options: [
      'Lavarropas no centrifuga',
      'Lavarropas no carga agua',
      'Lavarropas no desagota (se queda con agua)',
      'Lavarropas hace ruido muy fuerte al centrifugar',
      'Lavarropas pierde agua por debajo',
      'Lavarropas no traba la puerta (error de blocapuerta)',
      'Lavarropas no enciende o parpadean las luces'
    ]
  }
];

export const OTHER_SYMPTOM = 'Otro problema';

// Tipo de equipo de la orden de trabajo a partir del síntoma elegido
export const equipmentTypeFromNotes = (notes = '') => {
  const text = notes.toLowerCase();
  for (const group of SYMPTOM_GROUPS) {
    if (group.options.some(o => text.includes(o.toLowerCase()))) return group.equipmentType;
  }
  if (text.includes('ventana')) return 'Aire Ventana';
  if (text.includes('split') || text.includes('aire')) return 'Aire Split';
  if (text.includes('lavarropas')) return 'Lavarropas Frontal';
  return 'Otro';
};

// ¿El síntoma es de un aire acondicionado? (para pedir marca/modelo/frigorías)
export const isAirConditioner = (notes = '') => ['Aire Split', 'Aire Ventana'].includes(equipmentTypeFromNotes(notes));
