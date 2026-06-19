import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// During local dev (`npm run dev`) the frontend runs on :5173 and calls /api,
// which Vite proxies to the backend on :8000. This avoids CORS and keeps the
// same relative API paths used in the Docker/nginx setup.
export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    port: 5173,
    proxy: {
      "/api": {
        target: process.env.VITE_PROXY_TARGET || "http://localhost:8000",
        changeOrigin: true,
      },
    },
  },
});
