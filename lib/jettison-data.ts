// Mock domain data for Jettison demo screens.
// Uses domain language locked in the brief: Trip, Member, Organizer, Visibility,
// Join request, Expense, Share, Post, Reaction, Notification, etc.

export type Member = {
  id: string
  handle: string
  name: string
  avatar: string
}

export type Trip = {
  id: string
  slug: string
  name: string
  startDate: string
  endDate: string
  dateRange: string
  cover: string
  coverAlt: string
  stamp: { code: string; label: string } // Postal stamp motif on cover
  destination: string
  visibility: "private" | "unlisted" | "public"
  members: Member[]
  memberCount: number
  organizer: Member
  vibes: string[]
}

export type Post = {
  id: string
  slug: string
  trip: Trip
  author: Member
  publishedAt: string
  caption: string
  body?: string
  image: string
  imageAlt: string
  taggedMoment: string
  reactions: { join: number; save: number; wow: number }
  commentCount: number
  photoCount: number
  status: "published" | "pending_review" | "rejected"
}

export const members: Record<string, Member> = {
  maya: {
    id: "u_maya",
    handle: "mayakim",
    name: "Maya Kim",
    avatar: "/jettison/avatars/maya.jpg",
  },
  alex: {
    id: "u_alex",
    handle: "alexkim",
    name: "Alex Kim",
    avatar: "/jettison/avatars/alex.jpg",
  },
  jamie: {
    id: "u_jamie",
    handle: "jamierivera",
    name: "Jamie Rivera",
    avatar: "/jettison/avatars/jamie.jpg",
  },
  leah: {
    id: "u_leah",
    handle: "leahpark",
    name: "Leah Park",
    avatar: "/jettison/avatars/leah.jpg",
  },
  evan: {
    id: "u_evan",
    handle: "evanlee",
    name: "Evan Lee",
    avatar: "/jettison/avatars/evan.jpg",
  },
  taylor: {
    id: "u_taylor",
    handle: "taylor",
    name: "Taylor Brooks",
    avatar: "/jettison/avatars/taylor.jpg",
  },
  noor: {
    id: "u_noor",
    handle: "noor",
    name: "Noor Ahmed",
    avatar: "/jettison/avatars/noor.jpg",
  },
}

const m = members

export const trips: Trip[] = [
  {
    id: "t_tokyo",
    slug: "tokyo-long-weekend",
    name: "Tokyo Long Weekend",
    startDate: "2026-05-16",
    endDate: "2026-05-19",
    dateRange: "May 16 – May 19",
    cover: "/jettison/trips/tokyo.jpg",
    coverAlt: "Shibuya crossing at dusk, neon signs reflecting on wet pavement.",
    stamp: { code: "TOKYO\nJPN", label: "Tokyo, Japan" },
    destination: "Tokyo, Japan",
    visibility: "private",
    organizer: m.maya,
    members: [m.maya, m.alex, m.jamie, m.leah, m.evan],
    memberCount: 6,
    vibes: ["City", "Food", "Nightlife"],
  },
  {
    id: "t_palmsprings",
    slug: "palm-springs-pool-house",
    name: "Palm Springs Pool House",
    startDate: "2026-05-23",
    endDate: "2026-05-26",
    dateRange: "May 23 – May 26",
    cover: "/jettison/trips/palm-springs.jpg",
    coverAlt: "Midcentury pool with the San Jacinto mountain in the background.",
    stamp: { code: "PSP\nUSA", label: "Palm Springs, California" },
    destination: "Palm Springs, California",
    visibility: "public",
    organizer: m.taylor,
    members: [m.taylor, m.alex, m.jamie, m.maya, m.noor, m.leah],
    memberCount: 6,
    vibes: ["Pool", "Slow", "Desert"],
  },
  {
    id: "t_bigsur",
    slug: "big-sur-road-trip",
    name: "Big Sur Road Trip",
    startDate: "2026-06-06",
    endDate: "2026-06-09",
    dateRange: "Jun 6 – Jun 9",
    cover: "/jettison/trips/big-sur.jpg",
    coverAlt: "Big Sur coastal cliff and ocean at golden hour.",
    stamp: { code: "BIG SUR\nUSA", label: "Big Sur, California" },
    destination: "Big Sur, California",
    visibility: "public",
    organizer: m.evan,
    members: [m.evan, m.maya, m.leah, m.alex],
    memberCount: 4,
    vibes: ["Coast", "Drive", "Slow"],
  },
  {
    id: "t_joshuatree",
    slug: "joshua-tree-escape",
    name: "Joshua Tree Escape",
    startDate: "2026-06-06",
    endDate: "2026-06-09",
    dateRange: "Jun 6 – Jun 9",
    cover: "/jettison/trips/joshua-tree.jpg",
    coverAlt: "Joshua tree against red rocks under clear desert sky.",
    stamp: { code: "JOSHUA\nTREE", label: "Joshua Tree, California" },
    destination: "Joshua Tree, California",
    visibility: "private",
    organizer: m.leah,
    members: [m.leah, m.maya, m.alex, m.jamie],
    memberCount: 4,
    vibes: ["Desert", "Hike", "Stars"],
  },
  {
    id: "t_desertgetaway",
    slug: "desert-weekend-getaway",
    name: "Desert Weekend Getaway",
    startDate: "2026-05-30",
    endDate: "2026-06-01",
    dateRange: "May 30 – Jun 1",
    cover: "/jettison/trips/desert.jpg",
    coverAlt: "Desert sunset with cacti silhouettes against a pink sky.",
    stamp: { code: "DESERT", label: "Mojave, California" },
    destination: "Mojave, California",
    visibility: "public",
    organizer: m.noor,
    members: [m.noor, m.maya, m.evan],
    memberCount: 3,
    vibes: ["Desert", "Sunset", "Slow"],
  },
]

export const tripsBySlug: Record<string, Trip> = Object.fromEntries(
  trips.map((t) => [t.slug, t]),
)

export const posts: Post[] = [
  {
    id: "p_neon",
    slug: "tokyo-neon-nights",
    trip: trips[0],
    author: m.maya,
    publishedAt: "May 17 · Shibuya Crossing",
    caption: "Neon nights and no wrong turns.",
    body: "Wandered out of the station with no plan. Three hours later, ramen, two arcades, and a record store I will be thinking about for years.",
    image: "/jettison/posts/neon-nights.jpg",
    imageAlt: "Crowds crossing Shibuya at dusk under glowing neon billboards.",
    taggedMoment: "Shibuya Crossing",
    reactions: { join: 12, save: 8, wow: 6 },
    commentCount: 4,
    photoCount: 3,
    status: "published",
  },
  {
    id: "p_izakaya",
    slug: "tiny-izakaya-big-memories",
    trip: trips[0],
    author: m.evan,
    publishedAt: "May 18 · Omoide Yokocho",
    caption: "Tiny izakaya, big memories.",
    image: "/jettison/posts/izakaya.jpg",
    imageAlt: "Warmly lit izakaya alley with red paper lanterns and diners.",
    taggedMoment: "Omoide Yokocho",
    reactions: { join: 9, save: 7, wow: 4 },
    commentCount: 2,
    photoCount: 2,
    status: "published",
  },
  {
    id: "p_desertdays",
    slug: "desert-days-starry-nights",
    trip: trips[3],
    author: m.leah,
    publishedAt: "May 25 · Joshua Tree",
    caption: "Desert days, starry nights.",
    image: "/jettison/posts/desert-days.jpg",
    imageAlt: "Joshua trees silhouetted against a glowing desert sunset.",
    taggedMoment: "Keys View",
    reactions: { join: 10, save: 6, wow: 5 },
    commentCount: 2,
    photoCount: 2,
    status: "published",
  },
]

export const postsBySlug: Record<string, Post> = Object.fromEntries(
  posts.map((p) => [p.slug, p]),
)

// Money — Palm Springs Pool House
export type Expense = {
  id: string
  label: string
  date: string
  paidBy: Member
  total: number
  share: number
  icon: "basket" | "van" | "towel" | "fuel" | "fork"
}

export const palmSpringsExpenses: Expense[] = [
  {
    id: "e1",
    label: "House groceries",
    date: "Apr 25",
    paidBy: m.taylor,
    total: 312.4,
    share: 52.07,
    icon: "basket",
  },
  {
    id: "e2",
    label: "Rental van",
    date: "Apr 24",
    paidBy: m.alex,
    total: 420.0,
    share: 70.0,
    icon: "van",
  },
  {
    id: "e3",
    label: "Pool towels",
    date: "Apr 24",
    paidBy: m.jamie,
    total: 48.6,
    share: 8.1,
    icon: "towel",
  },
  {
    id: "e4",
    label: "Gas + tolls",
    date: "Apr 23",
    paidBy: m.maya,
    total: 92.0,
    share: 15.33,
    icon: "fuel",
  },
]

export type DebtRow = {
  member: Member
  amount: number
  status: "due_soon" | "overdue" | "paid"
  lastReminder: string
}

export const palmSpringsDebts: DebtRow[] = [
  {
    member: m.alex,
    amount: 92.25,
    status: "overdue",
    lastReminder: "Apr 27",
  },
  {
    member: m.jamie,
    amount: 92.25,
    status: "due_soon",
    lastReminder: "Apr 27",
  },
]
