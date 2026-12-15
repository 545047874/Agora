import { installWebImport } from "./reader/web-server.mjs";
import vue from "@vitejs/plugin-vue";
import { installAssistant } from "./ai/server.mjs";
import { cpSync, mkdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
const publicDir = resolve("node_modules/.agora-assets");
const assets = resolve(publicDir, "pdfjs");
mkdirSync(assets, { recursive: true });
for (const src of [
  "build/pdf.min.mjs",
  "build/pdf.worker.min.mjs",
  "cmaps",
  "standard_fonts",
  "LICENSE",
]) {
  cpSync(
    resolve("node_modules/pdfjs-dist", src),
    resolve(assets, src.replace("build/", "")),
    { recursive: true },
  );
}
export default {
  publicDir,
  plugins: [
    vue(),
    {
      name: "agora-web-import",
      configureServer: installWebImport,
      configurePreviewServer: installWebImport,
    },
    {
      name: "agora-pdf-module",
      configureServer(server) {
        // Vite 3 appends ?import even for the prebuilt public ES module.
        const module = readFileSync(resolve(assets, "pdf.min.mjs"));
        server.middlewares.use((req, res, next) => {
          if (req.url?.split("?")[0] !== "/pdfjs/pdf.min.mjs") return next();
          res.setHeader("Content-Type", "application/javascript");
          res.end(module);
        });
      },
    },
    {
      name: "agora-local-assistant",
      configureServer: installAssistant,
      configurePreviewServer: installAssistant,
    },
  ],
};
