import path from "node:path";
import { defineConfig } from "vite";
import { svelte } from "@sveltejs/vite-plugin-svelte";

const designRootDir = path.resolve(__dirname, "../../design");
const designWebDir = path.resolve(designRootDir, "generated/web");
const designSkyDir = path.resolve(designRootDir, "sky");
const designIconsDir = path.resolve(designRootDir, "icons/phosphor");
const designIconDir = path.resolve(designRootDir, "icon");
const designFontsDir = path.resolve(designRootDir, "fonts");

export default defineConfig({
  plugins: [svelte()],
  resolve: {
    alias: {
      "@design": designWebDir,
      "@design-sky": designSkyDir,
      "@design-icons": designIconsDir,
      "@design-icon": designIconDir,
      "@design-fonts": designFontsDir,
    },
  },
  clearScreen: false,
  server: {
    port: 5173,
    strictPort: true,
    fs: {
      allow: [__dirname, designRootDir],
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
