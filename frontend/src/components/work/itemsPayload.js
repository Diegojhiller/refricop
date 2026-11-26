// Formato de los ítems que espera POST /works (el servidor toma el precio del catálogo)
export const toItemsPayload = (items) => items.map(({ serviceCatalogId, quantity }) => ({ serviceCatalogId, quantity }));
