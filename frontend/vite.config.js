import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    proxy: {
      "/analyze":       { target: "http://localhost:5000", changeOrigin: true },
      "/chat":          { target: "http://localhost:5000", changeOrigin: true },
      "/search":        { target: "http://localhost:5000", changeOrigin: true },
      "/upload":        { target: "http://localhost:5000", changeOrigin: true },
      "/analyze-image": { target: "http://localhost:5000", changeOrigin: true },
      "/detect-event":  { target: "http://localhost:5000", changeOrigin: true },
      "/timeline":      { target: "http://localhost:5000", changeOrigin: true },
      "/story":         { target: "http://localhost:5000", changeOrigin: true },
      "/emotions":      { target: "http://localhost:5000", changeOrigin: true },
      "/highlights":    { target: "http://localhost:5000", changeOrigin: true },
      "/gaps":          { target: "http://localhost:5000", changeOrigin: true },
      "/narration":     { target: "http://localhost:5000", changeOrigin: true },
      "/health":        { target: "http://localhost:5000", changeOrigin: true },
    },
  },
});