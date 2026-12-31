import { readFile } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import { extname, resolve, sep } from "node:path";

const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".wasm": "application/wasm", ".glb": "model/gltf-binary", ".ktx2": "image/ktx2", ".png": "image/png", ".webp": "image/webp", ".hdr": "application/octet-stream", ".svg": "image/svg+xml", ".ogg": "audio/ogg",
};
const HEADERS = {
  "Content-Security-Policy": "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; worker-src 'self' blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "same-origin",
};

/** Serves the built client, so page and socket share one origin. */
export function createHttp(staticDir: string | null): Server {
  const root = staticDir === null ? null : resolve(staticDir);
  return createServer(async (req, res) => {
    const end = (status: number, body: string | Buffer, type = "text/plain; charset=utf-8", extra = {}) => {
      res.writeHead(status, { ...HEADERS, "Content-Type": type, ...extra });
      res.end(req.method === "HEAD" ? undefined : body);
    };
    if (req.method !== "GET" && req.method !== "HEAD") return end(405, "Method not allowed");
    let path: string;
    try { path = decodeURIComponent(new URL(req.url ?? "/", "http://x").pathname); } catch { return end(400, "Bad request"); }
    if (path === "/healthz") return end(200, "ok");
    if (!root) return end(404, "Not found");
    const file = resolve(root, `.${path === "/" ? "/index.html" : path}`);
    if (!file.startsWith(root + sep) || path.includes("\0")) return end(404, "Not found");
    try {
      const body = await readFile(file);
      // Asset names contain a content hash, so they never change.
      const cache = path.startsWith("/assets/") ? "public, max-age=31536000, immutable" : "no-cache";
      end(200, body, TYPES[extname(file)] ?? "application/octet-stream", { "Cache-Control": cache });
    } catch {
      end(404, "Not found");
    }
  });
}
