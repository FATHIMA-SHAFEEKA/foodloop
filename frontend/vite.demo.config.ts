import { defineConfig, mergeConfig } from "vite";
import baseConfig from "./vite.config.ts";

export default defineConfig(
  mergeConfig(baseConfig, {
    server: {
      host: "127.0.0.1",
      port: 5617,
      strictPort: true,
      proxy: {
        "/api": {
          target: "http://127.0.0.1:5601",
          changeOrigin: true,
        },
      },
    },
  }),
);
