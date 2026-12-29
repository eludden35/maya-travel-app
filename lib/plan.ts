import "server-only";

import { fetchAction } from "convex/nextjs";

import { api } from "@/convex/_generated/api";
import { findAirport, type Airport } from "@/lib/airports";
import { convexAuthNextjsAccessToken, convexUrl } from "@/lib/convex/auth";
import { readQuery, runMutation } from "@/lib/convex/server";
import type { Board, PlanOp } from "@/lib/plan-types";

/** Trip planning, backed by convex/plan.ts. Every rule is enforced there. */

const OPS = {
  createDecision: api.plan.createDecision,
  updateDecision: api.plan.updateDecision,
  removeDecision: api.plan.removeDecision,
  addOption: api.plan.addOption,
  updateOption: api.plan.updateOption,
  removeOption: api.plan.removeOption,
  answer: api.plan.answer,
  lock: api.plan.lock,
  reopen: api.plan.reopen,
  setOut: api.plan.setOut,
  splitCost: api.plan.splitCost,
  setTarget: api.flights.setTarget,
  saveFlight: api.flights.saveFlight,
  removeFlight: api.flights.removeFlight,
  planIdea: api.plan.planIdea,
  unplanIdea: api.plan.unplanIdea,
} as const satisfies Record<PlanOp, unknown>;

/** The trip's plan, or `null` unless the viewer is a member. */
export async function getBoard(tripId: string): Promise<Board | null> {
  const board = await readQuery(api.plan.board, { tripId }, "getBoard");
  if (board === null) return null;
  // Names and places for the airports on this trip, so the browser never needs the whole list.
  const codes = new Set<string | null | undefined>([board.flights?.target?.airport, board.viewer?.home_airport]);
  for (const row of board.flights?.rows ?? []) codes.add(row.from).add(row.to);
  const airports: Record<string, Airport> = {};
  for (const code of codes) {
    const airport = findAirport(code);
    if (airport) airports[airport.code] = airport;
  }
  return { ...board, airports };
}

/**
 * Run one planning write. The arguments come from the browser as they are:
 * Convex validates their shape and decides whether the caller may.
 */
export async function runPlan(op: PlanOp, args: unknown): Promise<{ status: string; id: string | null }> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- validated by the Convex function
  const result = await runMutation(OPS[op] as any, args as any, `plan.${op}`);
  if (result === null) return { status: "unknown", id: null };
  return typeof result === "string" ? { status: result, id: null } : (result as { status: string; id: string | null });
}

export async function setPlanner(tripId: string, userId: string, on: boolean): Promise<string> {
  return (await runMutation(api.plan.setPlanner, { tripId, userId, on }, "setPlanner")) ?? "unknown";
}

/** Ask for starter ideas, written by Claude. Never throws: a miss is a status. */
export async function suggestIdeas(tripId: string): Promise<{ status: string; added: number }> {
  try {
    const token = (await convexAuthNextjsAccessToken()) ?? undefined;
    return await fetchAction(api.planIdeas.suggest, { tripId }, { url: convexUrl, token });
  } catch (error) {
    console.error("suggestIdeas failed", error instanceof Error ? error.message : String(error));
    return { status: "unknown", added: 0 };
  }
}

export type LinkPreview = { status: string; preview_id: string | null; title: string | null; image_url: string | null };

/** Read a pasted link's title and picture. Never throws: a miss is a status. */
export async function previewLink(url: string): Promise<LinkPreview> {
  try {
    const token = (await convexAuthNextjsAccessToken()) ?? undefined;
    return await fetchAction(api.plan.preview, { url }, { url: convexUrl, token });
  } catch (error) {
    console.error("previewLink failed", error instanceof Error ? error.message : String(error));
    return { status: "unknown", preview_id: null, title: null, image_url: null };
  }
}
