import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";

// Istanbul instrumentation — only active when VITE_COVERAGE=true (E2E coverage runs)
const coveragePlugins =
  process.env.VITE_COVERAGE === "true"
    ? // eslint-disable-next-line @typescript-eslint/no-require-imports
      [require("vite-plugin-istanbul")({ include: "src/**", extension: [".ts", ".tsx"] })]
    : [];

export default defineConfig({
  plugins: [react(), ...coveragePlugins],
  resolve: {
    alias: {
      "@kitsas/domain": path.resolve(
        __dirname,
        "../../packages/domain/src/index.ts"
      ),
    },
  },
  server: {
    port: 5173,
    proxy: {
      "/api": {
        target: "http://localhost:3001",
        changeOrigin: true,
      },
    },
  },
});
