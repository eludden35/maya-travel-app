import { getUnreadCounts } from "@/lib/notifications";

/** The top bar's badges ask for this now and then. Zeros when signed out. */
export async function GET(): Promise<Response> {
  try {
    return Response.json(await getUnreadCounts(), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error(error);
    return Response.json({ error: "unavailable" }, { status: 503 });
  }
}
