/**
 * Cliente de la API de KAFUR (mismo origen, sin CORS).
 * Todos los errores de red se traducen en `{ ok: false, error: "network" }`
 * para que la UI distinga "no hay conexión" de "el servidor dijo que no".
 */

export type WaitlistResult =
  | { ok: true; position: number; already: boolean }
  | { ok: false; error: string };

export async function joinWaitlist(email: string): Promise<WaitlistResult> {
  try {
    const response = await fetch("/api/waitlist", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });
    const data = (await response.json()) as {
      ok?: boolean;
      position?: number;
      already?: boolean;
      error?: string;
    };
    if (!response.ok || !data.ok || typeof data.position !== "number") {
      return { ok: false, error: data.error || `http_${response.status}` };
    }
    return { ok: true, position: data.position, already: Boolean(data.already) };
  } catch {
    return { ok: false, error: "network" };
  }
}

export type VerifyResult =
  | { ok: true; valid: true; code: string; serial: string; product: number }
  | { ok: true; valid: false; reason: string }
  | { ok: false; error: string };

export async function verifyPiece(code: string): Promise<VerifyResult> {
  try {
    const response = await fetch("/api/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code }),
    });
    const data = (await response.json()) as {
      ok?: boolean;
      valid?: boolean;
      code?: string;
      serial?: string;
      product?: number;
      reason?: string;
      error?: string;
    };
    if (!response.ok || !data.ok) {
      return { ok: false, error: data.error || `http_${response.status}` };
    }
    if (data.valid) {
      return {
        ok: true,
        valid: true,
        code: data.code || code,
        serial: data.serial || "",
        product: data.product || 1,
      };
    }
    return { ok: true, valid: false, reason: data.reason || "unknown" };
  } catch {
    return { ok: false, error: "network" };
  }
}
