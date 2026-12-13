import { defineConfig } from "vitest/config";

// Keep pure edge-helper tests independent of the frontend's jsdom setup.
export default defineConfig({
  test: {
    environment: "node",
    include: ["supabase/functions/_shared/*.test.ts"],
    maxWorkers: 2,
  },
});