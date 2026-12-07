import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { visualApiPlugin } from "./scripts/visual-api-plugin.ts";

export default defineConfig(({ mode }) => ({
  plugins: [react(), visualApiPlugin(mode === "test")],
  define: {
    __GRIMORIO_TEST_AUTH__: JSON.stringify(mode === "test"),
  },
  server: {
    port: 4173,
  },
  preview: {
    port: 4173,
  },
  test: {
    environment: "jsdom",
    globals: true,
    include: ["src/**/*.test.{ts,tsx}"],
    setupFiles: ["./test/setup.ts"],
    css: true,
    coverage: {
      reporter: ["text", "html"],
    },
  },
}));
