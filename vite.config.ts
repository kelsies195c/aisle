import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { aisleApiPlugin } from "./src/server/dev-proxy";

export default defineConfig(({ command }) => ({
  plugins: [react(), ...(command === "serve" ? [aisleApiPlugin()] : [])],
  build: {
    outDir: "dist",
    emptyOutDir: true,
  },
  test: {
    environment: "jsdom",
    globals: true,
    include: ["tests/**/*.test.{ts,tsx}"],
  },
}));
