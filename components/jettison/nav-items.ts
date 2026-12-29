import { ExploreIcon, HomeIcon, ProfileIcon, TripsIcon } from "@/components/jettison/icons";

export type NavItem = {
  href: string;
  label: string;
  icon: typeof HomeIcon;
  isCurrent: (pathname: string) => boolean;
};

/** Where the rail and the tab bar go. */
export function navItems(handle: string): NavItem[] {
  return [
    { href: "/", label: "Home", icon: HomeIcon, isCurrent: (path) => path === "/" },
    {
      href: "/explore",
      label: "Explore",
      icon: ExploreIcon,
      isCurrent: (path) => path === "/explore",
    },
    {
      href: "/trips",
      label: "Trips",
      icon: TripsIcon,
      isCurrent: (path) => path === "/trips" || path.startsWith("/trips/"),
    },
    {
      href: `/profile/${handle}`,
      label: "Profile",
      icon: ProfileIcon,
      isCurrent: (path) => path === `/profile/${handle}` || path.startsWith("/settings/"),
    },
  ];
}
