import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Build the React client from apps/web/ into the deployment's static output folder.
export default defineConfig({
  plugins: [react()],
  root: "apps/web",
  // strictPort is intentionally off: an orphaned dev server must not crash
  // startup — Vite simply picks the next free port and Netlify CLI proxies it.
  server: { port: 5173, strictPort: false },
  build: {
    outDir: "dist",
    emptyOutDir: true,
    rollupOptions: {
      output: {
        manualChunks: {
          "react-vendor": ["react", "react-dom"],
          "markdown-vendor": ["react-markdown", "remark-gfm"],
        },
      },
    },
  },
});
