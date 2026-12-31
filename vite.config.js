import { defineConfig } from "vite";

export default defineConfig({
  base: "./",
  assetsInclude: ["**/*.hdr", "**/*.glb"],
  build: {
    target: "esnext",
    assetsInlineLimit: 0,
  },
});
