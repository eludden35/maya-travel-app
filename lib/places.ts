import "server-only";

import { fetchAction } from "convex/nextjs";

import { api } from "@/convex/_generated/api";
import { convexAuthNextjsAccessToken, convexUrl } from "@/lib/convex/auth";
import type { PlaceSearch } from "@/lib/place-types";

/** Real places matching what someone typed, backed by convex/places.ts. Never throws: a miss is a status. */
export async function searchPlaces(text: string): Promise<PlaceSearch> {
  const token = (await convexAuthNextjsAccessToken()) ?? undefined;
  if (!token) return { status: "unauthorized", places: [] };
  try {
    return await fetchAction(api.places.search, { text }, { url: convexUrl, token });
  } catch (error) {
    console.error("searchPlaces failed", error instanceof Error ? error.message : String(error));
    return { status: "unavailable", places: [] };
  }
}
