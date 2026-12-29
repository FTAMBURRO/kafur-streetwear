/**
 * Flush de la outbox: envía los correos de la lista de espera que quedaron
 * encolados por no haber RESEND_API_KEY.
 *
 *   npm run mail:flush
 */
import { flushOutbox } from "./api.mjs";

try {
  const result = await flushOutbox();
  console.log(`outbox: ${result.sent} enviados, ${result.pending} pendientes`);
} catch (error) {
  console.error(String(error));
  process.exitCode = 1;
}
