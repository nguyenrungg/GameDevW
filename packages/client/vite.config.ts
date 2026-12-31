import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  // The page and the socket share one origin in development too.
  server: { port: 5173, strictPort: true, proxy: { "/socket.io": { target: "http://127.0.0.1:3100", ws: true } } },
  // Small sounds must stay files: the page may not read data: addresses (Content Security Policy).
  build: { assetsInlineLimit: (file) => (file.endsWith(".ogg") ? false : undefined), sourcemap: false, chunkSizeWarningLimit: 1500 },
});
