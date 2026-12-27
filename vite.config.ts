import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";
import runtimeErrorOverlay from "@replit/vite-plugin-runtime-error-modal";

// "pages" mode builds the server-free version that GitHub Pages hosts from /docs.
export default defineConfig(async ({ mode }) => ({
  base: mode === "pages" ? "/neon-beats/" : "/",
  plugins: [
    react(),
    runtimeErrorOverlay(),
    ...(process.env.NODE_ENV !== "production" &&
    process.env.REPL_ID !== undefined
      ? [
          await import("@replit/vite-plugin-cartographer").then((m) =>
            m.cartographer(),
          ),
          await import("@replit/vite-plugin-dev-banner").then((m) =>
            m.devBanner(),
          ),
        ]
      : []),
  ],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "client", "src"),
      "@shared": path.resolve(import.meta.dirname, "shared"),
      "@assets": path.resolve(import.meta.dirname, "attached_assets"),
    },
  },
  root: path.resolve(import.meta.dirname, "client"),
  build: {
    outDir: path.resolve(import.meta.dirname, mode === "pages" ? "docs" : "dist/public"),
    emptyOutDir: true,
    // Fixed file names, so a device holding an old copy of the page never asks
    // for a file that the next update has removed.
    ...(mode === "pages" && {
      rollupOptions: {
        output: {
          entryFileNames: "assets/game.js",
          chunkFileNames: "assets/[name].js",
          assetFileNames: "assets/[name][extname]",
        },
      },
    }),
  },
  server: {
    fs: {
      strict: true,
      deny: ["**/.*"],
    },
  },
}));
