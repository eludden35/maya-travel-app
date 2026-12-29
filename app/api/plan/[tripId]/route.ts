import { getBoard } from "@/lib/plan";
import { isRecordId } from "@/lib/record-id";

/** The trip's plan, asked for every few seconds by the open Plan tab. `null` unless a member. */
export async function GET(_request: Request, { params }: { params: Promise<{ tripId: string }> }): Promise<Response> {
  const { tripId } = await params;
  try {
    const board = isRecordId(tripId) ? await getBoard(tripId) : null;
    return Response.json(board, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error(error);
    return Response.json({ error: "unavailable" }, { status: 503 });
  }
}
