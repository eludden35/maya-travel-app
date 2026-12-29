import { getThread, markThreadRead } from "@/lib/messages";

/**
 * An open conversation asks for this every few seconds. Convex answers for
 * the signed-in person only; anyone else gets 404.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ handle: string }> },
): Promise<Response> {
  const { handle } = await params;
  try {
    const thread = await getThread(handle, null);
    if (thread === null) return Response.json({ error: "not_found" }, { status: 404 });
    return Response.json(thread, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error(error);
    return Response.json({ error: "unavailable" }, { status: 503 });
  }
}

/** The reader has it open. */
export async function POST(
  _request: Request,
  { params }: { params: Promise<{ handle: string }> },
): Promise<Response> {
  await markThreadRead((await params).handle);
  return new Response(null, { status: 204 });
}
