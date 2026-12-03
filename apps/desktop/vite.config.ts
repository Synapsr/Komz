import path from "node:path";
import { defineConfig } from "vite";
import { svelte } from "@sveltejs/vite-plugin-svelte";

const designWebDir = path.resolve(__dirname, "../../design/generated/web");

export default defineConfig({
  plugins: [svelte()],
  resolve: {
    alias: {
      "@design": designWebDir,
    },
  },
  clearScreen: false,
  server: {
    port: 5173,
    strictPort: true,
    fs: {
      allow: [__dirname, designWebDir],
    },
    watch: {
      ignored: ["**/src-tauri/**", "**/crates/**", "**/target/**"],
    },
  },
  build: {
    target: ["es2022", "chrome105", "safari15"],
    minify: "esbuild",
    sourcemap: false,
  },
});
