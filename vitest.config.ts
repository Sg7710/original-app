import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// 単体テスト(npm test)。「@/」は src を指す(tsconfig の paths と同じ)
export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    include: ["src/**/*.test.ts"],
  },
});
