import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  server: { fs: { allow: ["./", "../deployments", "../docs/THREAT_MODEL.md"].map((path) => fileURLToPath(new URL(path, import.meta.url))) } },
});
