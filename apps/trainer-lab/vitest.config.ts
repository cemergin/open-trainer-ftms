import vite from "./vite.config.ts";
import { defineConfig, mergeConfig } from "vitest/config";

export default mergeConfig(
  vite,
  defineConfig({
    test: {
      coverage: {
        provider: "v8",
        include: ["src/**/*.ts"],
        reporter: ["text-summary", "json", "json-summary", "lcov"],
        thresholds: {
          lines: 87,
          statements: 87,
          functions: 78,
          branches: 82,
          "src/{ride,ride-control,ride-plan,erg-transition,lab-checks,workout,analysis,services/storage}.ts":
            {
              perFile: true,
              lines: 95,
              statements: 95,
              branches: 85,
              functions: 95,
            },
          "src/{main,lab}.ts": { perFile: true, lines: 71, branches: 63 },
        },
      },
    },
  }),
);
