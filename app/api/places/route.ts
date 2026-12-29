import { searchPlaces } from "@/lib/places";

/** Places matching what someone typed in the trip form. Signed-in people only; convex/places.ts sets the limits. */
export async function GET(request: Request): Promise<Response> {
  const query = new URL(request.url).searchParams.get("q") ?? "";
  return Response.json(await searchPlaces(query), { headers: { "Cache-Control": "private, no-store" } });
}
