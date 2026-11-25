// Datos de contacto del negocio. COMPLETAR con los datos reales antes de publicar.
// Los campos vacíos (null) se ocultan automáticamente en la landing y en los PDF.
export const BUSINESS = {
  name: 'Refricop',
  tagline: 'Soluciones en refrigeración y lavarropas',
  // Teléfono visible, ej: '+54 9 351 123-4567'
  phone: import.meta.env.VITE_BUSINESS_PHONE || null,
  // WhatsApp solo con números y código de país, ej: '5493511234567'
  whatsapp: import.meta.env.VITE_BUSINESS_WHATSAPP || null,
  email: import.meta.env.VITE_BUSINESS_EMAIL || null,
  // Zona de cobertura, ej: 'Córdoba Capital y Gran Córdoba'
  serviceArea: import.meta.env.VITE_BUSINESS_AREA || null,
  hours: import.meta.env.VITE_BUSINESS_HOURS || 'Lunes a viernes de 9 a 19 hs · Sábados de 9 a 13 hs',
  warranty: 'Garantía de 3 meses en todas las reparaciones'
};

export const whatsappLink = (text = '') =>
  BUSINESS.whatsapp ? `https://wa.me/${BUSINESS.whatsapp}?text=${encodeURIComponent(text)}` : null;

export const APP_VERSION = '1.3.0';
