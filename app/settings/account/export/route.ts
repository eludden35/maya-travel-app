import { NextResponse, type NextRequest } from "next/server";

import { exportAccount } from "@/lib/account";
import { todayIso } from "@/lib/trip-look";

/** Downloads the signed-in person's data as one JSON file. */
export async function GET(request: NextRequest): Promise<Response> {
  let data: unknown;
  try {
    data = await exportAccount();
  } catch (error) {
    console.error(error);
    return new Response("Your data didn't load. Go back and try again.", { status: 503 });
  }
  if (data === null) {
    return NextResponse.redirect(new URL("/auth/sign-in?next=/settings/account", request.url));
  }
  return new Response(JSON.stringify(data, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="jettison-${todayIso()}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
