import { defineConfig, searchForWorkspaceRoot } from "vite";
import react from "@vitejs/plugin-react";
import { resolve } from "node:path";

export default defineConfig({
  plugins: [react()],
  resolve: { dedupe: ["react", "react-dom"] },
  server: {
    fs: { allow: [searchForWorkspaceRoot(process.cwd()), resolve(process.cwd(), "..")] },
  },
});
