import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// In development, requests to /api/* are forwarded to the FastAPI server,
// so the backend needs no CORS configuration.
export default defineConfig({
  plugins: [react()],
  // three.js is loaded on demand for the landing page scene only.
  build: { chunkSizeWarningLimit: 600 },
  server: {
    port: 5173,
    proxy: {
      "/api": {
        // Override with FINDWISE_API, e.g. $env:FINDWISE_API="http://127.0.0.1:8001"
        target: process.env.FINDWISE_API ?? "http://127.0.0.1:8000",
        changeOrigin: true,
        timeout: 60_000,
        proxyTimeout: 60_000,
        rewrite: (path) => path.replace(/^\/api/, ""),
      },
    },
  },
});
