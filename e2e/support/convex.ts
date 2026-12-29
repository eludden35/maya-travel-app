import { execFileSync } from "node:child_process";

/**
 * Test hooks on the Convex deployment this folder is linked to (convex/
 * testing.ts), called with the deployment's admin credentials through
 * `npx convex run`. They work only where the deployment sets E2E_TESTING=1.
 */
function convexRun(fn: string, args: Record<string, unknown>): unknown {
  const output = execFileSync("npx", ["convex", "run", fn, JSON.stringify(args)], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
  });
  return JSON.parse(output.trim());
}

/**
 * A sign-in code for `email`. Asks for a new one, which replaces the code
 * the app just sent; the app accepts whichever code is newest.
 */
export async function signInCodeFor(email: string): Promise<string> {
  return convexRun("testing:issueSignInCode", { email }) as string;
}

/** The path of the seeded trip called `name` (seeded by `seed:run`). */
export function tripPath(name: string): string {
  const id = convexRun("testing:tripIdByName", { name });
  if (typeof id !== "string") {
    throw new Error(`No seeded trip called ${name}; run: npx convex run seed:run`);
  }
  return `/trips/${id}`;
}
