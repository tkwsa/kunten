import { resolve } from "node:path";
import { defineConfig } from "vite";

const root = import.meta.dirname;

/**
 * content script のビルド。executeScript の files で差し込むと classic script になり import を使えないので、
 * 依存をすべて1ファイルにまとめた IIFE にする。本体のビルドのあとに実行し、dist を消さない
 */
export const config = defineConfig({
  build: {
    outDir: "dist",
    emptyOutDir: false,
    lib: {
      entry: resolve(root, "src/content/main.ts"),
      formats: ["iife"],
      name: "kuntenContent",
      fileName: function () {
        return "content.js";
      },
    },
  },
});

// Vite は設定ファイルの default export を読むため、ここだけ default export にする
export default config;
