import store from "./data/products.json";

/** Envío gratis desde este monto (ARS). Se cambia en data/products.json. */
export const FREE_SHIPPING_THRESHOLD = store.shipping.freeFrom;
/** Costo fijo de envío, o null si todavía se coordina con cada comprador. */
export const SHIPPING_FLAT: number | null = store.shipping.flat;
