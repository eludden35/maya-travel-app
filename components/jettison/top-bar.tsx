import Link from "next/link";

import { AccountMenu } from "@/components/jettison/account-menu";
import { SearchIcon } from "@/components/jettison/icons";
import { SearchBox } from "@/components/jettison/search-box";
import { UnreadBadges } from "@/components/jettison/unread-badges";
import type { ProfileRow } from "@/lib/profiles";

export function TopBar({ profile }: { profile: ProfileRow }) {
  return (
    <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-hairline bg-paper/90 px-4 py-2 backdrop-blur-sm lg:px-6">
      <Link
        href="/"
        className="inline-flex min-h-11 items-center font-display text-xl text-ink lg:hidden"
      >
        Jettison
      </Link>
      <div className="hidden max-w-xl flex-1 lg:block">
        <SearchBox />
      </div>
      <div className="flex items-center gap-1 sm:gap-2">
        <Link
          href="/search"
          aria-label="Search"
          className="inline-flex h-11 w-11 items-center justify-center rounded-full text-secondary hover:bg-card hover:text-ink lg:hidden"
        >
          <SearchIcon />
        </Link>
      <UnreadBadges />
      <AccountMenu
        id={profile.id}
        name={profile.display_name}
        avatarUrl={profile.avatar_url}
        handle={profile.handle}
        isModerator={profile.is_moderator}
      />
      </div>
    </header>
  );
}
