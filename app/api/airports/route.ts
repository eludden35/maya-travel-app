import { searchAirports } from "@/lib/airports";

/** Airports matching what someone typed in a flight form. Public reference data. */
export function GET(request: Request): Response {
  const query = new URL(request.url).searchParams.get("q") ?? "";
  const found = query.length > 60 ? [] : searchAirports(query);
  return Response.json(found, { headers: { "Cache-Control": "public, max-age=86400" } });
}
