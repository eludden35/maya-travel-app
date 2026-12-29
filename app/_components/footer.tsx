import Link from "next/link";

/**
 * Global footer — three legal links and a note about them.
 *
 * Server component (no "use client", no client JS). Rendered once in the
 * root layout after `{children}`, so it ships on every route. The body
 * chrome is `min-h-full flex flex-col` and pages use `flex-1`, so this
 * pins to the bottom on short routes and trails the content on long ones.
 *
 * Visual treatment per `.cursor/skills/project-ui-ux/SKILL.md`: warm card
 * surface above paper, hairline divider. No emoji, no icons —
 * legal links should read as quietly considered, not decorative.
 */
export function Footer() {
  return (
    <footer className="border-t border-hairline bg-card text-secondary">
      <div className="mx-auto w-full max-w-prose px-4 py-5 flex flex-col items-center gap-1 text-center">
        <nav aria-label="Legal" className="w-full">
          <ul className="flex flex-wrap justify-center gap-x-3 text-sm">
            <li>
              <Link
                href="/legal/terms"
                className="inline-flex items-center justify-center min-h-11 px-2 underline decoration-hairline underline-offset-4 hover:text-ink"
              >
                Terms
              </Link>
            </li>
            <li>
              <Link
                href="/legal/community-guidelines"
                className="inline-flex items-center justify-center min-h-11 px-2 underline decoration-hairline underline-offset-4 hover:text-ink"
              >
                Guidelines
              </Link>
            </li>
            <li>
              <Link
                href="/legal/privacy"
                className="inline-flex items-center justify-center min-h-11 px-2 underline decoration-hairline underline-offset-4 hover:text-ink"
              >
                Privacy
              </Link>
            </li>
          </ul>
        </nav>

        <p className="text-xs text-secondary">
          Template documents, not yet reviewed by a lawyer.
        </p>
      </div>
    </footer>
  );
}
