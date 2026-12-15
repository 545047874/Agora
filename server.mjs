import { createServer } from "node:http";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { installAssistant } from "./ai/server.mjs";
import { installWebImport } from "./reader/web-server.mjs";

const routes = new Map();
const adapter = {
  middlewares: { use: (path, handler) => routes.set(path, handler) },
};
installAssistant(adapter);
installWebImport(adapter);

const root = resolve("dist");
const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".mjs": "text/javascript",
  ".css": "text/css",
  ".ttf": "font/ttf",
};

createServer(async (req, res) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  try {
    const path = new URL(req.url, "http://localhost").pathname;
    const handler = routes.get(path);
    if (handler) return await handler(req, res);
    if (!["HEAD", "GET"].includes(req.method)) return res.writeHead(405).end();
    if (path === "/healthz") return res.end("ok");
    const file = resolve(root, path === "/" ? "index.html" : "." + path);
    if (!file.startsWith(root + sep) || !(await stat(file)).isFile())
      return res.writeHead(404).end();
    res.setHeader(
      "Content-Type",
      mime[extname(file)] || "application/octet-stream",
    );
    res.setHeader(
      "Cache-Control",
      path.startsWith("/assets/")
        ? "public,max-age=31536000,immutable"
        : "no-cache",
    );
    if (req.method === "HEAD") return res.end();
    createReadStream(file)
      .on("error", () => res.destroy())
      .pipe(res);
  } catch (error) {
    if (res.headersSent) return res.destroy();
    res.writeHead(error.code === "ENOENT" ? 404 : 500).end();
  }
}).listen(8080, process.env.AGORA_HOST || "127.0.0.1");
