import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Account deleted · Jettison",
};

/** Where deleting an account ends. */
export default function GoodbyePage() {
  return (
    <main className="paper-grain flex flex-1 flex-col items-center justify-center px-6 py-16 text-center text-ink">
      <h1 className="font-display text-4xl">Your account is deleted.</h1>
      <p className="mt-3 max-w-sm text-secondary">
        The rest of what you added is being removed now. Safe travels.
      </p>
      <Link href="/" className="mt-6 inline-flex min-h-11 items-center text-ink underline underline-offset-4">
        Back to the start
      </Link>
    </main>
  );
}
