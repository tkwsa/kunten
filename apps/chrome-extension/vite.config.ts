import { resolve } from "node:path";
import { defineConfig } from "vite";

const root = import.meta.dirname;

// dev の watch (--mode watch) では dist を消さない。先に作った content.js が消えるため
export const config = defineConfig(function ({ mode }) {
  return {
    build: {
      outDir: "dist",
      emptyOutDir: mode !== "watch",
      // 拡張機能のページでは modulepreload の polyfill が不要
      modulePreload: { polyfill: false },
      rolldownOptions: {
        input: {
          playground: resolve(root, "playground.html"),
          offscreen: resolve(root, "offscreen.html"),
          background: resolve(root, "src/background.ts"),
        },
        output: {
          // manifest.json から固定名で参照するため、エントリはハッシュを付けない
          entryFileNames: "[name].js",
          chunkFileNames: "chunks/[name]-[hash].js",
          assetFileNames: "assets/[name]-[hash][extname]",
        },
      },
    },
  };
});

// Vite は設定ファイルの default export を読むため、ここだけ default export にする
export default config;
