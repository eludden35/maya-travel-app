"use server";

import { revalidatePath } from "next/cache";

import { getBoard, previewLink, runPlan, setPlanner, suggestIdeas, type LinkPreview } from "@/lib/plan";
import { PLAN_OPS, type PlanOp, type PlanResult } from "@/lib/plan-types";
import { isRecordId } from "@/lib/record-id";

/**
 * One planning write, then the plan as it now stands, so the screen updates
 * in the same round trip. Convex checks the arguments and the caller.
 */
export async function planAction(tripId: string, op: PlanOp, args: unknown): Promise<PlanResult> {
  if (!isRecordId(tripId) || !PLAN_OPS.includes(op)) return { status: "not_found", id: null, board: null };
  const result = await runPlan(op, args);
  let board = null;
  try {
    board = await getBoard(tripId);
  } catch (error) {
    console.error(error);
  }
  return { ...result, board };
}

/** Starter ideas for the things-to-do board, then the plan as it now stands. */
export async function suggestIdeasAction(tripId: string): Promise<PlanResult & { added: number }> {
  if (!isRecordId(tripId)) return { status: "not_found", id: null, board: null, added: 0 };
  const { status, added } = await suggestIdeas(tripId);
  let board = null;
  try {
    board = await getBoard(tripId);
  } catch (error) {
    console.error(error);
  }
  return { status, id: null, board, added };
}

export async function previewLinkAction(url: string): Promise<LinkPreview> {
  if (typeof url !== "string" || url.length > 2000) {
    return { status: "invalid_url", preview_id: null, title: null, image_url: null };
  }
  return await previewLink(url);
}

/** The organizer names a member a planner, or takes it back. */
export async function setPlannerAction(tripId: string, userId: string, on: boolean): Promise<void> {
  if (!isRecordId(tripId) || !isRecordId(userId)) return;
  await setPlanner(tripId, userId, on);
  revalidatePath(`/trips/${tripId}`);
}
