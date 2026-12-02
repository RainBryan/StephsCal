import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // A fixed zone makes date tests behave the same on every machine and CI.
    env: { TZ: "America/Los_Angeles" },
    include: ["src/**/*.test.ts"],
  },
});
