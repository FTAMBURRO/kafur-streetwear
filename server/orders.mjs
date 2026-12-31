/**
 * Pedidos de KAFUR + cobro con Mercado Pago (Checkout Pro, API de Orders).
 *
 *   POST /api/checkout               valida la bolsa, guarda el pedido y devuelve la URL de pago
 *   GET  /api/order?id=…             estado del pedido (para la página de vuelta)
 *   GET  /api/stock                  stock que queda, descontando lo ya pagado
 *   POST /api/mercadopago/webhook    aviso de Mercado Pago
 *
 * Los precios SIEMPRE salen de src/data/products.json: lo que manda el
 * navegador (salvo qué, qué talle y cuántas) no se usa para cobrar.
 *
 * Variables (ver .env.example): MP_ACCESS_TOKEN, MP_WEBHOOK_SECRET, PUBLIC_URL,
 * KAFUR_ORDERS_EMAIL. Sin MP_ACCESS_TOKEN el checkout responde "not_configured".
 *
 * El stock se descuenta cuando el pago se acredita, no al iniciar la compra:
 * dos personas pagando a la vez la última unidad pueden sobrevender una.
 */
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const DATA_DIR = process.env.KAFUR_DATA_DIR || join(HERE, "data");
const ORDERS_FILE = join(DATA_DIR, "orders.ndjson");
const STORE_FILE = join(HERE, "..", "src", "data", "products.json");
const MP_API = process.env.MP_API_URL || "https://api.mercadopago.com";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const WASHES = ["original", "vintage", "sunFaded"];

const readStore = () => JSON.parse(readFileSync(STORE_FILE, "utf8"));

/** Cada línea es una foto completa del pedido; gana la última de cada id. */
function readOrders() {
  const orders = new Map();
  if (!existsSync(ORDERS_FILE)) return orders;
  for (const line of readFileSync(ORDERS_FILE, "utf8").split("\n")) {
    if (!line) continue;
    try {
      const order = JSON.parse(line);
      orders.set(order.id, order);
    } catch {
      /* línea cortada: se ignora */
    }
  }
  return orders;
}

function saveOrder(order) {
  if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true });
  appendFileSync(ORDERS_FILE, JSON.stringify({ ...order, updatedAt: new Date().toISOString() }) + "\n");
}

export function currentStock() {
  const stock = Object.fromEntries(readStore().products.map((p) => [p.id, { ...p.stock }]));
  for (const order of readOrders().values()) {
    if (order.status !== "paid") continue;
    for (const item of order.items) {
      if (stock[item.id]?.[item.size] === undefined) continue;
      stock[item.id][item.size] = Math.max(0, stock[item.id][item.size] - item.quantity);
    }
  }
  return stock;
}

const text = (value, max) => String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max);

/** Arma el pedido con datos propios. Tira { code } si algo no cierra. */
function buildOrder(body) {
  const fail = (code, extra) => { throw Object.assign(new Error(code), { code, extra }); };
  const store = readStore();
  const stock = currentStock();

  const buyer = {
    name: text(body?.buyer?.name, 120),
    email: text(body?.buyer?.email, 160).toLowerCase(),
    phone: text(body?.buyer?.phone, 40),
    address: text(body?.buyer?.address, 200),
    city: text(body?.buyer?.city, 100),
    province: text(body?.buyer?.province, 60),
    zip: text(body?.buyer?.zip, 12),
    notes: text(body?.buyer?.notes, 300),
  };
  for (const field of ["name", "phone", "address", "city", "province", "zip"]) {
    if (!buyer[field]) fail("field", field);
  }
  if (!EMAIL_RE.test(buyer.email)) fail("field", "email");

  if (!Array.isArray(body?.items) || !body.items.length || body.items.length > 40) fail("empty");
  const wanted = {};
  const items = body.items.map((raw) => {
    const product = store.products.find((p) => p.id === raw?.id);
    const quantity = Number(raw?.quantity);
    if (!product || !store.sizes.includes(raw.size) || !Number.isInteger(quantity) || quantity < 1) fail("empty");
    const key = `${product.id}:${raw.size}`;
    wanted[key] = (wanted[key] ?? 0) + quantity;
    if (wanted[key] > (stock[product.id][raw.size] ?? 0)) fail("stock", { id: product.id, size: raw.size });
    return {
      id: product.id,
      code: product.code,
      name: product.es.name,
      size: raw.size,
      wash: WASHES.includes(raw.wash) ? raw.wash : "original",
      quantity,
      price: product.price,
    };
  });

  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const { freeFrom, flat } = store.shipping;
  const shipping = subtotal >= freeFrom ? 0 : flat; // null = se coordina aparte
  return {
    id: randomUUID(),
    status: "pending",
    createdAt: new Date().toISOString(),
    buyer,
    items,
    subtotal,
    shipping,
    total: subtotal + (shipping ?? 0),
  };
}

function siteUrl(req) {
  if (process.env.PUBLIC_URL) return process.env.PUBLIC_URL.replace(/\/+$/, "");
  return `http://${req.headers.host || "localhost"}`;
}

async function mpFetch(path, options = {}) {
  const response = await fetch(`${MP_API}${path}`, {
    ...options,
    signal: AbortSignal.timeout(15_000),
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.MP_ACCESS_TOKEN}`,
      ...options.headers,
    },
  });
  if (!response.ok) throw new Error(`mercadopago ${response.status}: ${(await response.text()).slice(0, 400)}`);
  return response.json();
}

async function createPayment(order, base) {
  const back = `${base}/gracias?pedido=${order.id}`;
  const items = order.items.map((item) => ({
    title: `KAFUR ${item.name} / ${item.size}`,
    unit_price: item.price.toFixed(2),
    quantity: item.quantity,
  }));
  if (order.shipping) items.push({ title: "Envío", unit_price: order.shipping.toFixed(2), quantity: 1 });
  return mpFetch("/v1/orders", {
    method: "POST",
    headers: { "X-Idempotency-Key": order.id },
    body: JSON.stringify({
      type: "online",
      processing_mode: "manual",
      total_amount: order.total.toFixed(2),
      external_reference: order.id,
      payer: { email: order.buyer.email },
      items,
      // Sin restringir medios de pago: tarjeta, débito, dinero en cuenta y efectivo.
      config: { online: { success_url: back, failure_url: back, pending_url: back, auto_return: "approved" } },
    }),
  });
}

/** Pregunta a Mercado Pago por el pedido y guarda el estado si cambió. */
async function syncOrder(order, notify) {
  if (!order.mpId || !process.env.MP_ACCESS_TOKEN) return order;
  const remote = await mpFetch(`/v1/orders/${encodeURIComponent(order.mpId)}`);
  if (remote.external_reference !== order.id) return order;
  const paid = remote.status === "processed" && Number(remote.total_paid_amount) >= order.total;
  const status = paid
    ? "paid"
    : ["canceled", "cancelled", "expired", "failed"].includes(remote.status)
      ? "failed"
      : ["refunded", "charged_back"].includes(remote.status)
        ? "refunded"
        : order.status === "paid"
          ? "paid"
          : "pending";
  // Releer: otro aviso pudo haberlo guardado mientras esperábamos la respuesta.
  const latest = readOrders().get(order.id) ?? order;
  if (latest.status === status) return latest;
  const next = { ...latest, status };
  saveOrder(next);
  if (status === "paid") await notify(next);
  return next;
}

/** Firma de Mercado Pago: HMAC-SHA256 de "id:…;request-id:…;ts:…;". */
export function validSignature({ signature, requestId, dataId, secret }) {
  const parts = Object.fromEntries(
    String(signature ?? "").split(",").map((part) => part.split("=").map((piece) => piece.trim())),
  );
  if (!parts.ts || !/^[0-9a-f]{64}$/.test(parts.v1 ?? "")) return false;
  const manifest =
    (dataId ? `id:${String(dataId).toLowerCase()};` : "") + (requestId ? `request-id:${requestId};` : "") + `ts:${parts.ts};`;
  const expected = createHmac("sha256", secret).update(manifest).digest();
  return timingSafeEqual(expected, Buffer.from(parts.v1, "hex"));
}

const money = (value) => `$${value.toLocaleString("es-AR")}`;

/** Devuelve true si atendió la ruta. `tools` son los helpers de api.mjs. */
export async function handleOrders(req, res, url, tools) {
  const { send, readJsonBody, rateLimited, ip, dispatchEmail } = tools;

  const notify = async (order) => {
    const lines = order.items.map((i) => `${i.quantity} x ${i.name} / talle ${i.size} / ${i.wash} — ${money(i.price * i.quantity)}`);
    const summary = `${lines.join("\n")}\nTotal pagado: ${money(order.total)}`;
    await dispatchEmail(
      order.buyer.email,
      "Tu compra en KAFUR está confirmada",
      `Hola ${order.buyer.name},\n\nRecibimos tu pago.\n\n${summary}\n\nTe escribimos para coordinar la entrega.\nPedido: ${order.id}\n\n— KAFUR / Buenos Aires`,
    );
    if (process.env.KAFUR_ORDERS_EMAIL) {
      const b = order.buyer;
      await dispatchEmail(
        process.env.KAFUR_ORDERS_EMAIL,
        `Venta nueva: ${money(order.total)}`,
        `${summary}\nEnvío: ${order.shipping === null ? "a coordinar" : money(order.shipping)}\n\n${b.name}\n${b.email} / ${b.phone}\n${b.address}, ${b.city}, ${b.province} (${b.zip})\n${b.notes}\n\nPedido: ${order.id}`,
      );
    }
  };

  if (req.method === "GET" && url.pathname === "/api/stock") {
    send(res, 200, { ok: true, stock: currentStock() });
    return true;
  }

  if (req.method === "GET" && url.pathname === "/api/order") {
    if (rateLimited(ip, "order")) return send(res, 429, { ok: false, error: "rate" }), true;
    let order = readOrders().get(url.searchParams.get("id") ?? "");
    if (!order) return send(res, 404, { ok: false, error: "not_found" }), true;
    if (order.status === "pending") {
      try {
        order = await syncOrder(order, notify);
      } catch (error) {
        console.error("[pedido]", String(error));
      }
    }
    // Solo el estado: los datos del comprador no salen por acá.
    send(res, 200, { ok: true, status: order.status, total: order.total });
    return true;
  }

  if (req.method === "POST" && url.pathname === "/api/checkout") {
    if (rateLimited(ip, "checkout")) return send(res, 429, { ok: false, error: "rate" }), true;
    const body = await readJsonBody(req, 16_384);
    let order;
    try {
      order = buildOrder(body);
    } catch (error) {
      if (!error.code) throw error;
      return send(res, 400, { ok: false, error: error.code, detail: error.extra }), true;
    }
    if (!process.env.MP_ACCESS_TOKEN) return send(res, 503, { ok: false, error: "not_configured" }), true;
    try {
      const payment = await createPayment(order, siteUrl(req));
      if (!payment.checkout_url) throw new Error("respuesta sin checkout_url");
      saveOrder({ ...order, mpId: payment.id });
      send(res, 200, { ok: true, id: order.id, url: payment.checkout_url });
    } catch (error) {
      console.error("[checkout]", String(error));
      send(res, 502, { ok: false, error: "payment" });
    }
    return true;
  }

  if (req.method === "POST" && url.pathname === "/api/mercadopago/webhook") {
    const body = await readJsonBody(req, 65_536);
    const dataId = url.searchParams.get("data.id") ?? body?.data?.id;
    const secret = process.env.MP_WEBHOOK_SECRET;
    // Sin clave no se confía en nadie: el estado igual se consulta en /api/order.
    if (
      !secret ||
      !validSignature({ signature: req.headers["x-signature"], requestId: req.headers["x-request-id"], dataId, secret })
    ) {
      return send(res, 401, { ok: false, error: "signature" }), true;
    }
    const order = [...readOrders().values()].find((item) => item.mpId === dataId);
    // Si Mercado Pago no responde, tiramos 500 para que vuelva a avisar.
    if (order) await syncOrder(order, notify);
    send(res, 200, { ok: true });
    return true;
  }

  return false;
}
