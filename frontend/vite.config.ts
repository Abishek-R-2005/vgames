import { defineConfig, loadEnv } from "vite";
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  return {
    optimizeDeps: { entries: ["index.html", "src/game/engine.ts"] },
    server: {
      host: "127.0.0.1",
      port: 5173,
      strictPort: true,
      proxy: {
        "/api":
          env.TREASURE_API ||
          process.env.TREASURE_API ||
          "http://127.0.0.1:8173",
      },
    },
    build: { chunkSizeWarningLimit: 1250 },
  };
});
