import type { IncomingMessage, ServerResponse } from "node:http";

/** Devuelve `true` si la request atendió una ruta /api/*. */
export declare function handleApi(req: IncomingMessage, res: ServerResponse): Promise<boolean>;

/** Envía los correos encolados en la outbox (requiere RESEND_API_KEY). */
export declare function flushOutbox(): Promise<{ sent: number; pending: number }>;
