import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Claude Code session worktrees, each a full checkout with its own
    // .next build output. They live inside this folder but aren't part of it.
    ".claude/**",
    // Convex codegen output (`npx convex dev`).
    "convex/**/_generated/**",
    // MapLibre's worker, copied by scripts/copy-map-worker.mjs.
    "public/map/**",
  ]),
]);

export default eslintConfig;
