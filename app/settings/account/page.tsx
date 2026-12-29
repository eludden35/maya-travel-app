import type { Metadata } from "next";
import Link from "next/link";

import { DeleteAccountForm } from "@/app/settings/account/delete-form";
import { AppShell } from "@/components/jettison/app-shell";
import { PageHeader } from "@/components/jettison/page-header";
import { getDeletionPreview } from "@/lib/account";
import { getViewer, requireProfileFor } from "@/lib/profiles";

export const metadata: Metadata = {
  title: "Account · Jettison",
};

const CARD = "flex flex-col gap-3 rounded-xl border bg-paper p-5 sm:p-7";

/** Your address, a copy of your data, and deleting the account. */
export default async function AccountPage() {
  const profile = await requireProfileFor("/settings/account");
  const [viewer, preview] = await Promise.all([getViewer(), getDeletionPreview()]);
  const unsettled = preview?.unsettled ?? [];
  const handedOver = preview?.handed_over ?? [];

  return (
    <AppShell profile={profile}>
      <div className="mx-auto flex max-w-xl flex-col">
        <PageHeader title="Account" backHref={`/profile/${profile.handle}`} backLabel="Back to your profile" />
        <div className="flex flex-col gap-5">
          <section aria-labelledby="sign-in-address" className={`${CARD} border-hairline`}>
            <h2 id="sign-in-address" className="font-display text-xl text-ink">
              Sign-in email
            </h2>
            <p className="wrap-anywhere text-body">{viewer?.email}</p>
            <p className="text-sm text-secondary">We send sign-in codes here. Nobody else sees it.</p>
          </section>

          <section aria-labelledby="your-data" className={`${CARD} border-hairline`}>
            <h2 id="your-data" className="font-display text-xl text-ink">
              Your data
            </h2>
            <p className="text-sm leading-relaxed text-secondary">
              One file with your profile, trips, expenses, posts, comments and messages. Photos are
              links, so save any you want before you delete your account.
            </p>
            {/* A plain link: a client-side navigation can't download. */}
            <a
              href="/settings/account/export"
              download
              className="inline-flex h-12 items-center justify-center rounded-md border border-hairline bg-paper px-6 font-medium text-ink hover:bg-card sm:self-start"
            >
              Download your data
            </a>
          </section>

          <section aria-labelledby="delete-account" className={`${CARD} border-error/40`}>
            <h2 id="delete-account" className="font-display text-xl text-ink">
              Delete your account
            </h2>
            {unsettled.length > 0 ? (
              <>
                <p className="text-sm text-secondary">
                  These trips aren&apos;t settled yet. Settle up first, so nobody loses track of what
                  they&apos;re owed.
                </p>
                <ul className="flex flex-col">
                  {unsettled.map((trip) => (
                    <li key={trip.id}>
                      <Link
                        href={`/trips/${trip.id}?tab=money#settle-up`}
                        className="inline-flex min-h-11 items-center text-ink underline decoration-ember underline-offset-4"
                      >
                        {trip.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <>
                <p className="text-sm leading-relaxed text-secondary">
                  This removes your profile, photos, posts, comments and messages. It can&apos;t be
                  undone. Expenses and payments stay on your trips for the others&apos; balances,
                  without your name.
                </p>
                {handedOver.length > 0 ? (
                  <ul className="list-disc pl-5 text-sm text-secondary">
                    {handedOver.map((trip) => (
                      <li key={trip.id}>
                        {trip.to ?? "Another member"} becomes the organizer of{" "}
                        <span className="font-medium text-ink">{trip.name}</span>.
                      </li>
                    ))}
                  </ul>
                ) : null}
                <DeleteAccountForm handle={profile.handle} />
              </>
            )}
          </section>
        </div>
      </div>
    </AppShell>
  );
}
