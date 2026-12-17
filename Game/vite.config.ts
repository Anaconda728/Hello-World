import { defineConfig } from "vite";

export default defineConfig({
  // Relative asset paths: the build works from any folder or static host.
  base: "./",
  assetsInclude: ["**/*.glb"],
  server: { host: true, port: 5173 },
  build: { target: "es2022", chunkSizeWarningLimit: 1200 },
  test: { environment: "node", include: ["tests/**/*.test.ts"] },
});
