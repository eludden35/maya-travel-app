import { members, type Member } from "./jettison-data"

// The active session user (the writer of "fromMe" messages).
// In a real app this would come from auth.
export const currentUser: Member = members.alex

export type ThreadMessage = {
  id: string
  fromMe: boolean
  text: string
  time: string
  /** Optional postcard-style stamp on a trip note. */
  stamp?: { label: string; sub?: string }
}

export type Conversation = {
  /** URL slug used in /messages/[handle] */
  handle: string
  name: string
  /** Last-message preview shown in row */
  last: string
  /** Short relative timestamp ("10:12 AM", "Mon", "Apr 22") */
  time: string
  /** Number of unread messages — 0 means read */
  unread: number
  member: Member
  /** Optional trip context to display under the name */
  tripName?: string
  /** Full thread, oldest first */
  thread: ThreadMessage[]
}

export const conversations: Conversation[] = [
  {
    handle: "jamie-rivera",
    name: "Jamie Rivera",
    last: "Stunning. Added it to our list. Save me a spot by that view.",
    time: "10:12 AM",
    unread: 0,
    member: members.jamie,
    tripName: "Joshua Tree Escape",
    thread: [
      {
        id: "m1",
        fromMe: true,
        text: "Hey Jamie,\n\nThe Hidden Valley trailhead at golden hour is something else. The way the light hits the boulders—wild.\n\nWish you were here.\n\n– Alex",
        time: "9:41 AM",
        stamp: { label: "JOSHUA", sub: "TREE" },
      },
      {
        id: "m2",
        fromMe: false,
        text: "Stunning. Added it to our list.\n\nSave me a spot by that view.",
        time: "10:12 AM",
      },
    ],
  },
  {
    handle: "alex-kim",
    name: "Alex Kim",
    last: "Sending the receipt for groceries — paid by Taylor.",
    time: "Yesterday",
    unread: 2,
    member: members.alex,
    tripName: "Palm Springs Pool House",
    thread: [
      {
        id: "m1",
        fromMe: false,
        text: "Receipts incoming. Splitting groceries with Taylor — I'll add it to the trip.",
        time: "Yesterday 5:14 PM",
      },
      {
        id: "m2",
        fromMe: false,
        text: "Sending the receipt for groceries — paid by Taylor.",
        time: "Yesterday 5:16 PM",
      },
    ],
  },
  {
    handle: "leah-park",
    name: "Leah Park",
    last: "Want to do the sunrise hike at Hidden Valley?",
    time: "Mon",
    unread: 0,
    member: members.leah,
    tripName: "Joshua Tree Escape",
    thread: [
      {
        id: "m1",
        fromMe: false,
        text: "Want to do the sunrise hike at Hidden Valley?",
        time: "Mon 7:48 PM",
      },
      {
        id: "m2",
        fromMe: true,
        text: "Yes. Coffee at the lot, on the trail by 5:30.",
        time: "Mon 8:02 PM",
      },
    ],
  },
  {
    handle: "evan-lee",
    name: "Evan Lee",
    last: "Booked the rental — thread coming with the details.",
    time: "Apr 22",
    unread: 0,
    member: members.evan,
    tripName: "Big Sur Road Trip",
    thread: [
      {
        id: "m1",
        fromMe: false,
        text: "Booked the rental — thread coming with the details.",
        time: "Apr 22 · 11:14 AM",
      },
      {
        id: "m2",
        fromMe: true,
        text: "Legend. Looping it into the trip itinerary now.",
        time: "Apr 22 · 11:30 AM",
      },
    ],
  },
  {
    handle: "taylor",
    name: "Taylor Brooks",
    last: "Pool towels arrived. We're $48 over budget but worth it.",
    time: "Apr 18",
    unread: 0,
    member: members.taylor,
    tripName: "Palm Springs Pool House",
    thread: [
      {
        id: "m1",
        fromMe: false,
        text: "Pool towels arrived. We're $48 over budget but worth it.",
        time: "Apr 18 · 3:02 PM",
      },
      {
        id: "m2",
        fromMe: true,
        text: "Adding it to Money. Splitting evenly.",
        time: "Apr 18 · 3:04 PM",
      },
    ],
  },
]

export const totalUnread = conversations.reduce((acc, c) => acc + c.unread, 0)

export function getConversationByHandle(handle: string): Conversation | undefined {
  return conversations.find((c) => c.handle === handle)
}
