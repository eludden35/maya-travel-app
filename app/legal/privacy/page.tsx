// Source lineage: adapted from Stripe and Geneva privacy-policy templates,
// paraphrased into Jettison's social + payments framing. No verbatim copy.
// The "money data is never visible to non-trip-members" hard rule is from
// `docs/adr/0002-social-vision-pivot.md` and is repeated on the Terms page
// on purpose. See `.cursor/plans/s3a17_legal_pages.plan.md`.

import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

const LAST_UPDATED = "2026-12-29";

export const metadata: Metadata = {
  title: "Privacy Policy · Jettison",
  description:
    "Template Privacy Policy for Jettison — what we collect, what we never keep, and who can see what.",
};

export default function PrivacyPolicyPage() {
  return (
    <main className="flex flex-1 flex-col items-center px-6 py-12 bg-paper text-ink">
      <article className="w-full max-w-prose flex flex-col gap-10">
        <header className="flex flex-col gap-3">
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-secondary">
            Jettison · Legal
          </p>
          <h1 className="font-display text-3xl sm:text-4xl leading-tight">
            Privacy Policy
          </h1>
          <p className="font-mono text-xs text-secondary tabular-nums">
            Last updated <span className="text-ink">{LAST_UPDATED}</span>
          </p>
        </header>

        <aside
          role="note"
          aria-label="Disclaimer"
          className="rounded-md border border-hairline bg-card px-4 py-3 text-sm text-secondary"
        >
          <span className="font-mono uppercase tracking-[0.15em] text-xs text-ink">
            Note —
          </span>{" "}
          Template document, not yet reviewed by counsel. See{" "}
          <span className="font-mono text-xs text-ink">ADR 0002</span> for
          the Phase 2 legal-review gate.
        </aside>

        <Section number="01" heading="What we collect">
          <p>To run Jettison we collect:</p>
          <ul className="flex flex-col gap-2 pl-5 list-disc marker:text-muted">
            <li>
              <strong className="font-medium text-ink">Your account.</strong>{" "}
              Email address (used to sign you in), handle, display name, and
              optional bio.
            </li>
            <li>
              <strong className="font-medium text-ink">Your avatar.</strong>{" "}
              Stored only after EXIF GPS metadata is stripped on upload.
            </li>
            <li>
              <strong className="font-medium text-ink">Messages.</strong>{" "}
              What you write to other people. Only the two of you can read
              it, unless one of you reports a message.
            </li>
            <li>
              <strong className="font-medium text-ink">Trip data.</strong>{" "}
              Trips you create or join, the members on them, the posts and
              photos you publish to them.
            </li>
            <li>
              <strong className="font-medium text-ink">
                Payment metadata.
              </strong>{" "}
              Amounts, member shares, and settlement timestamps.{" "}
              <em>Never</em> raw card numbers, bank credentials, or other
              payment instruments — those stay with the payment provider.
            </li>
            <li>
              <strong className="font-medium text-ink">Operational signals.</strong>{" "}
              Device type, IP address, and request timing, used for security,
              rate limiting, and abuse prevention.
            </li>
          </ul>
        </Section>

        <Section number="02" heading="What we do not keep">
          <p>Some data is intentionally outside our reach:</p>
          <ul className="flex flex-col gap-2 pl-5 list-disc marker:text-muted">
            <li>
              <strong className="font-medium text-ink">
                GPS coordinates from your images.
              </strong>{" "}
              Stripped during upload and never written to our storage.
            </li>
            <li>
              <strong className="font-medium text-ink">
                Raw payment instruments.
              </strong>{" "}
              Card numbers and bank credentials are handled by our payment
              provider; Jettison only sees the metadata above.
            </li>
            <li>
              <strong className="font-medium text-ink">
                Browsing telemetry beyond what runs the service.
              </strong>{" "}
              No third-party ad-tracking pixels at MVP.
            </li>
          </ul>
        </Section>

        <Section number="03" heading="Where data lives">
          <p>
            Jettison runs on Convex — the database, sign-in sessions and
            image storage. Production data is hosted in the United States
            at MVP. Backups are encrypted
            at rest.
          </p>
          <p className="text-secondary text-sm">
            Region selection is a placeholder until production is locked
            down.
          </p>
        </Section>

        <Section number="04" heading="Who can see what">
          <p>
            <strong className="font-medium text-ink">
              Money data is visible only to members of the trip it belongs to,
            </strong>{" "}
            no matter what — this is the hard rule from{" "}
            <span className="font-mono text-xs text-ink">ADR 0002</span>. A
            public trip shares its name, dates, description, and the posts its members make public at the
            visibility you set; it never shares the amounts.
          </p>
          <p>
            Each post is visible to the people on the trip and to the audience
            its author picks: just the trip, their followers, or everyone on
            Jettison. Your follower and following lists are
            visible to anyone who can see your profile. Your handle and
            display name are public; your email is not.
          </p>
        </Section>

        <Section number="05" heading="Third parties">
          <p>
            Jettison shares data with a small, named set of vendors that
            help us run the service:
          </p>
          <ul className="flex flex-col gap-2 pl-5 list-disc marker:text-muted">
            <li>
              <strong className="font-medium text-ink">Convex</strong> —
              database, authentication, storage.
            </li>
            <li>
              <strong className="font-medium text-ink">
                Payment provider (TBD)
              </strong>{" "}
              — handles the actual movement of money. Their privacy notice
              will be linked here once the payments slice ships.
            </li>
            <li>
              <strong className="font-medium text-ink">Resend</strong> —
              sign-in code emails.
            </li>
            <li>
              <strong className="font-medium text-ink">Geoapify</strong> —
              finds real places as you type a trip&rsquo;s destination. It gets
              the words you type there from our server, not the trip, who is on
              it, or your IP address. We keep those words for about a month,
              without your name, so we don&rsquo;t ask twice.
            </li>
            <li>
              <strong className="font-medium text-ink">OpenFreeMap</strong> —
              the map&rsquo;s background. When you open a map, your browser
              loads it from them, so they see your IP address.
            </li>
          </ul>
          <p>
            Moderators see content that someone reported, who wrote it and who
            reported it. We don&rsquo;t share it with anyone else unless the
            law requires it.
          </p>
        </Section>

        <Section number="06" heading="Your rights">
          <p>
            You can download your data and delete your account from{" "}
            <Link href="/settings/account" className="text-ink underline underline-offset-4">
              Account
            </Link>
            . Deleting removes your profile, photos, posts, comments, messages
            and follows. Expenses and payments on shared trips stay in the
            trip&rsquo;s ledger, without your name, so the other
            members&rsquo; balances stay correct. Reports stay too, unnamed.
          </p>
        </Section>

        <Section number="07" heading="Children">
          <p>
            Jettison is for people 18 and older at MVP. We do not knowingly
            collect data from anyone under 18. If you believe a child has
            created an account, write to the privacy inbox below and we
            will remove the account.
          </p>
        </Section>

        <Section number="08" heading="Changes">
          <p>
            When this Privacy Policy changes materially, we will let you
            know in-app and by email at least seven days before the change
            takes effect.
          </p>
        </Section>

        <Section number="09" heading="Contact">
          <p>
            Privacy questions and data requests go to{" "}
            <a
              className="underline decoration-hairline underline-offset-4 hover:text-ink"
              href="mailto:privacy@jettison.app"
            >
              privacy@jettison.app
            </a>
            .
          </p>
          <p className="text-secondary text-sm">
            The privacy@ inbox address is a placeholder until the production
            domain is live.
          </p>
        </Section>
      </article>
    </main>
  );
}

function Section({
  number,
  heading,
  children,
}: {
  number: string;
  heading: string;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-3">
      <p className="font-mono text-xs uppercase tracking-[0.2em] text-secondary">
        Section {number}
      </p>
      <h2 className="font-display text-xl sm:text-2xl leading-snug">
        {heading}
      </h2>
      <div className="flex flex-col gap-3 text-base leading-relaxed">
        {children}
      </div>
    </section>
  );
}
