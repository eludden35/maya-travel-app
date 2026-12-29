import Link from "next/link";
import type { ReactNode } from "react";

import { BackIcon } from "@/components/jettison/icons";

/** A focused screen's top line: back, a centered title, and room for one action. */
export function PageHeader({
  title,
  backHref,
  backLabel,
  action,
}: {
  title: string;
  backHref: string;
  backLabel: string;
  action?: ReactNode;
}) {
  return (
    <header className="mb-5 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
      <Link
        href={backHref}
        aria-label={backLabel}
        className="-ml-2 inline-flex h-11 w-11 items-center justify-center rounded-full text-secondary hover:bg-card hover:text-ink"
      >
        <BackIcon />
      </Link>
      <h1 className="font-display text-xl leading-tight text-ink sm:text-2xl">{title}</h1>
      <div className="flex justify-end">{action}</div>
    </header>
  );
}
