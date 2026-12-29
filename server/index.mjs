/**
 * Servidor de producción KAFUR: sirve `dist/` con la API montada.
 *
 *   npm run build && npm start
 *
 * Puerto: process.env.PORT || 8080.
 */
import http from "node:http";
import { readFile } from "node:fs/promises";
import { dirname, extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { handleApi } from "./api.mjs";

const ROOT = dirname(fileURLToPath(import.meta.url));
const DIST = join(ROOT, "..", "dist");
const PORT = Number(process.env.PORT) || 8080;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
  ".map": "application/json; charset=utf-8",
};

async function serveStatic(req, res) {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(req.url || "/", "http://localhost").pathname);
  } catch {
    res.statusCode = 400;
    return res.end("Bad request");
  }
  if (pathname.endsWith("/")) pathname += "index.html";

  const filePath = normalize(join(DIST, pathname));
  if (!filePath.startsWith(DIST)) {
    res.statusCode = 403;
    return res.end("Forbidden");
  }

  try {
    const data = await readFile(filePath);
    res.statusCode = 200;
    res.setHeader("Content-Type", MIME[extname(filePath).toLowerCase()] || "application/octet-stream");
    res.end(data);
    return;
  } catch {
    // SPA fallback: rutas sin extensión devuelven index.html.
    if (!extname(pathname)) {
      try {
        const html = await readFile(join(DIST, "index.html"));
        res.statusCode = 200;
        res.setHeader("Content-Type", MIME[".html"]);
        return res.end(html);
      } catch {
        /* sin dist: cae al 404 de abajo */
      }
    }
    res.statusCode = 404;
    res.end("Not found");
  }
}

const server = http.createServer(async (req, res) => {
  try {
    const handled = await handleApi(req, res);
    if (handled) return;
    await serveStatic(req, res);
  } catch (error) {
    res.statusCode = 500;
    res.end(String(error));
  }
});

server.listen(PORT, () => {
  console.log(`KAFUR en http://localhost:${PORT}`);
});
