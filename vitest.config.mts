import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

const alias = {
  "@": fileURLToPath(new URL("./", import.meta.url)),
  // Unit tests import server-only modules for their pure helpers.
  "server-only": fileURLToPath(new URL("./test/server-only-stub.ts", import.meta.url)),
};

export default defineConfig({
  resolve: { alias },
  test: {
    projects: [
      {
        resolve: { alias },
        test: {
          name: "unit",
          include: ["lib/**/*.test.ts", "app/**/*.test.ts"],
          environment: "node",
          // lib/convex/auth.ts builds its clients at import; nothing is called.
          env: { NEXT_PUBLIC_CONVEX_URL: "https://unit-tests.invalid" },
        },
      },
      {
        // Convex functions, run in-process by convex-test against an
        // in-memory database: the authorization tests that replaced pgTAP.
        test: {
          name: "convex",
          include: ["convex/**/*.test.ts"],
          environment: "edge-runtime",
          setupFiles: ["convex/test.mocks.ts"],
          server: { deps: { inline: ["convex-test"] } },
        },
      },
    ],
  },
});
