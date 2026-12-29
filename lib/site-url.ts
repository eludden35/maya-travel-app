import "server-only";

/**
 * Canonical origin for links we put in emails and redirects.
 *
 * Never derived from request headers: the Origin and Host headers are
 * caller-controlled, and an allow-list with a wildcard would let an attacker
 * point a sign-in link at their own site. Set `SITE_URL` per environment
 * (e.g. https://uat.example.com). Without it, a Vercel deployment uses its
 * own Vercel-assigned domain and local development uses http://localhost:3000.
 */
export function getSiteUrl(): string {
  const configured = process.env.SITE_URL?.trim();
  if (configured) {
    return configured.replace(/\/+$/, "");
  }
  if (process.env.NODE_ENV !== "production") {
    return "http://localhost:3000";
  }
  // Vercel sets these itself for every build; they are not caller-controlled.
  // Production uses the project's production domain, a preview its branch URL.
  const vercelHost =
    process.env.VERCEL_ENV === "production"
      ? process.env.VERCEL_PROJECT_PRODUCTION_URL
      : (process.env.VERCEL_BRANCH_URL ?? process.env.VERCEL_URL);
  if (vercelHost) {
    return `https://${vercelHost}`;
  }
  throw new Error("SITE_URL must be set in production");
}
