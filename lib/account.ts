import "server-only";

import { api } from "@/convex/_generated/api";
import { readQuery, runMutation } from "@/lib/convex/server";
import { statusResult, type Failure } from "@/lib/rpc-result";

/** Taking your data and deleting your account, backed by convex/account.ts. */

export type DeletionPreview = {
  /** Trips with money outstanding. Any of these blocks deleting. */
  unsettled: { id: string; name: string }[];
  /** Trips that pass to someone else. */
  handed_over: { id: string; name: string; to: string | null }[];
};

export type DeleteAccountResult =
  | { ok: true }
  | { ok: false; error: "wrong_handle" | "unsettled_balance" | "unauthorized" | "unknown" };

const DELETE_ERRORS: readonly Failure<DeleteAccountResult>[] = [
  "wrong_handle",
  "unsettled_balance",
  "unauthorized",
];

export async function getDeletionPreview(): Promise<DeletionPreview | null> {
  return await readQuery(api.account.deletionPreview, {}, "getDeletionPreview");
}

export async function deleteAccount(confirm: string): Promise<DeleteAccountResult> {
  const status = await runMutation(api.account.deleteMine, { confirm }, "deleteAccount");
  return statusResult("deleteAccount", status, DELETE_ERRORS);
}

/** Plain JSON, or `null` when signed out. */
export async function exportAccount(): Promise<unknown> {
  return await readQuery(api.account.exportMine, {}, "exportAccount");
}
