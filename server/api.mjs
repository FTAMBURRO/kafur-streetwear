/**
 * API de KAFUR — lista de espera DROP 002 + verificador + pedidos (orders.mjs).
 *
 * Sin dependencias: un handler `(req, res) => boolean` que se monta como
 * middleware de Vite (dev/preview) y como servidor standalone (producción).
 *
 * Persistencia en `server/data/`:
 *   - waitlist.ndjson  — anotaciones reales (una línea por correo)
 *   - registry.json    — códigos emitidos del DROP 001 (committeado)
 *   - verify-log.ndjson— intentos de verificación
 *   - outbox.ndjson    — correos en cola cuando no hay RESEND_API_KEY
 *
 * Correo: si `RESEND_API_KEY` está seteado se envía por la API de Resend
 * (https://resend.com). Si no, la anotación queda registrada y el correo
 * queda en la outbox para `npm run mail:flush` cuando haya clave.
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { handleOrders } from "./orders.mjs";

// Claves locales: .env en la raíz del proyecto (nunca se sube al repo).
try {
  process.loadEnvFile(join(dirname(fileURLToPath(import.meta.url)), "..", ".env"));
} catch {
  /* sin .env: se usan las variables del entorno */
}

const DATA_DIR = process.env.KAFUR_DATA_DIR || join(dirname(fileURLToPath(import.meta.url)), "data");
const WAITLIST_FILE = join(DATA_DIR, "waitlist.ndjson");
const REGISTRY_FILE = join(dirname(fileURLToPath(import.meta.url)), "data", "registry.json");
const VERIFY_LOG = join(DATA_DIR, "verify-log.ndjson");
const OUTBOX_FILE = join(DATA_DIR, "outbox.ndjson");

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const CODE_RE = /^KFR-\d{3}-\d{5}$/;

// Rate limit en memoria: 30 req/min por IP por endpoint.
const rateBuckets = new Map();
function rateLimited(ip, bucket) {
  const key = `${ip}:${bucket}`;
  const now = Date.now();
  const entry = rateBuckets.get(key);
  if (!entry || now > entry.reset) {
    rateBuckets.set(key, { count: 1, reset: now + 60_000 });
    return false;
  }
  entry.count += 1;
  return entry.count > 30;
}

function ensureData() {
  if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true });
}

function readJsonBody(req, limit = 4096) {
  return new Promise((resolve) => {
    let size = 0;
    const chunks = [];
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > limit) {
        resolve(null); // demasiado grande: corto
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8")));
      } catch {
        resolve(null);
      }
    });
    req.on("error", () => resolve(null));
  });
}

function send(res, status, body) {
  const payload = JSON.stringify(body);
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(payload);
}

function clientIp(req) {
  return req.socket?.remoteAddress || "unknown";
}

function readWaitlist() {
  if (!existsSync(WAITLIST_FILE)) return [];
  return readFileSync(WAITLIST_FILE, "utf8")
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      try {
        return JSON.parse(line);
      } catch {
        return null;
      }
    })
    .filter(Boolean);
}

function readRegistry() {
  if (!existsSync(REGISTRY_FILE)) return {};
  try {
    return JSON.parse(readFileSync(REGISTRY_FILE, "utf8"));
  } catch {
    return {};
  }
}

/** Dígito de control: (suma de los 5 dígitos) % 10 === último dígito. */
function checkDigit(code) {
  const match = /^([A-Z]{3}-\d{3})-(\d{5})$/.exec(code);
  if (!match) return false;
  const serial = match[2];
  const sum = serial.split("").reduce((total, digit) => total + Number(digit), 0);
  return sum % 10 === Number(serial[4]);
}

/**
 * Envío de correo por Resend si hay clave; si no, queda en la outbox.
 * Nunca tira hacia el cliente: el registro siempre persiste.
 */
async function dispatchEmail(to, subject, text) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.KAFUR_MAIL_FROM || "KAFUR <hola@kafur.dev>";
  if (!apiKey) {
    ensureData();
    appendFileSync(OUTBOX_FILE, JSON.stringify({ to, subject, text, queuedAt: new Date().toISOString() }) + "\n");
    return "queued";
  }
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [to], subject, text }),
    });
    if (!response.ok) throw new Error(`resend ${response.status}`);
    return "sent";
  } catch (error) {
    ensureData();
    appendFileSync(OUTBOX_FILE, JSON.stringify({ to, subject, text, error: String(error), queuedAt: new Date().toISOString() }) + "\n");
    return "queued";
  }
}

async function handleWaitlist(req, res, ip) {
  if (rateLimited(ip, "waitlist")) return send(res, 429, { ok: false, error: "rate" });
  const body = await readJsonBody(req);
  const email = String(body?.email ?? "").trim().toLowerCase();
  if (!EMAIL_RE.test(email)) return send(res, 400, { ok: false, error: "email" });

  ensureData();
  const entries = readWaitlist();
  const existing = entries.find((entry) => entry.email === email);
  if (existing) {
    // Ya anotado: devolvemos su lugar real (idempotente).
    return send(res, 200, { ok: true, position: existing.position, already: true });
  }

  const entry = { email, position: entries.length + 1, joinedAt: new Date().toISOString() };
  appendFileSync(WAITLIST_FILE, JSON.stringify(entry) + "\n");

  const mail = await dispatchEmail(
    email,
    "Estás en la lista del DROP 002 — KAFUR",
    `Hola,\n\nTu lugar en la lista del DROP 002 es el #${entry.position}. Te avisamos antes que nadie el día del drop.\n\n— KAFUR / Buenos Aires`
  );

  return send(res, 200, { ok: true, position: entry.position, already: false, email: mail });
}

async function handleVerify(req, res, ip) {
  if (rateLimited(ip, "verify")) return send(res, 429, { ok: false, error: "rate" });
  const body = await readJsonBody(req);
  const code = String(body?.code ?? "").trim().toUpperCase();
  const base = { code, at: new Date().toISOString(), ip };

  if (!CODE_RE.test(code)) {
    ensureData();
    appendFileSync(VERIFY_LOG, JSON.stringify({ ...base, result: "format" }) + "\n");
    return send(res, 200, { ok: true, valid: false, reason: "format" });
  }
  if (!checkDigit(code)) {
    ensureData();
    appendFileSync(VERIFY_LOG, JSON.stringify({ ...base, result: "checkdigit" }) + "\n");
    return send(res, 200, { ok: true, valid: false, reason: "checkdigit" });
  }

  const registry = readRegistry();
  const issued = registry[code];
  ensureData();
  if (!issued) {
    appendFileSync(VERIFY_LOG, JSON.stringify({ ...base, result: "unknown" }) + "\n");
    return send(res, 200, { ok: true, valid: false, reason: "unknown" });
  }

  appendFileSync(VERIFY_LOG, JSON.stringify({ ...base, result: "valid", product: issued.product }) + "\n");
  return send(res, 200, {
    ok: true,
    valid: true,
    code,
    serial: code.slice(8),
    product: issued.product,
    name: issued.name,
  });
}

/**
 * Handler único. Devuelve `true` si atendió la request.
 * Montaje: Vite `server.middlewares.use(handler)` o `node:http`.
 */
export async function handleApi(req, res) {
  const url = (req.url || "").split("?")[0];
  if (!url.startsWith("/api/")) return false;

  try {
    if (req.method === "GET" && url === "/api/health") {
      send(res, 200, { ok: true, service: "kafur-api" });
      return true;
    }
    if (req.method === "POST" && url === "/api/waitlist") {
      await handleWaitlist(req, res, clientIp(req));
      return true;
    }
    if (req.method === "POST" && url === "/api/verify") {
      await handleVerify(req, res, clientIp(req));
      return true;
    }
    const tools = { send, readJsonBody, rateLimited, dispatchEmail, ip: clientIp(req) };
    if (await handleOrders(req, res, new URL(req.url || "/", "http://localhost"), tools)) return true;
    send(res, 404, { ok: false, error: "not_found" });
    return true;
  } catch (error) {
    console.error("[api]", error);
    send(res, 500, { ok: false, error: "server" });
    return true;
  }
}

/** Flush de la outbox: envía los correos encolados (requiere RESEND_API_KEY). */
export async function flushOutbox() {
  if (!existsSync(OUTBOX_FILE)) return { sent: 0, pending: 0 };
  if (!process.env.RESEND_API_KEY) throw new Error("RESEND_API_KEY no está seteado");
  const lines = readFileSync(OUTBOX_FILE, "utf8").split("\n").filter(Boolean);
  const pending = [];
  let sent = 0;
  for (const line of lines) {
    let item;
    try {
      item = JSON.parse(line);
    } catch {
      continue;
    }
    const result = await dispatchEmail(item.to, item.subject, item.text);
    if (result === "queued") pending.push(line);
    else sent += 1;
  }
  if (pending.length) writeFileSync(OUTBOX_FILE, pending.join("\n") + "\n");
  else if (existsSync(OUTBOX_FILE)) writeFileSync(OUTBOX_FILE, "");
  return { sent, pending: pending.length };
}
