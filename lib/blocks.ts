import "server-only";

import { api } from "@/convex/_generated/api";
import { readQuery, runMutation } from "@/lib/convex/server";

/**
 * Server-only block and mute helpers (Bead tripplanner-s3a.16), backed by
 * convex/social.ts. Blocks are visible only to the blocker; the blocked
 * party never learns. Blocking removes follows in both directions. Mutes
 * only change the muter's own reads.
 */

export type BlockResult =
  | { ok: true }
  | {
      ok: false;
      error:
        | "already_blocking"
        | "cannot_self_block"
        | "profile_not_found"
        | "unauthorized"
        | "unknown";
    };

export type UnblockResult =
  | { ok: true }
  | { ok: false; error: "unauthorized" | "unknown" };

export type MuteResult =
  | { ok: true }
  | {
      ok: false;
      error:
        | "already_muting"
        | "cannot_self_mute"
        | "profile_not_found"
        | "unauthorized"
        | "unknown";
    };

export type UnmuteResult =
  | { ok: true }
  | { ok: false; error: "unauthorized" | "unknown" };

function pick<E extends string>(status: string | null, known: readonly E[]) {
  if (status === "ok") return { ok: true as const };
  return { ok: false as const, error: known.find((code) => code === status) ?? ("unknown" as const) };
}

export async function blockProfile(blockedId: string): Promise<BlockResult> {
  const status = await runMutation(api.social.block, { profileId: blockedId }, "blockProfile");
  return pick(status, ["already_blocking", "cannot_self_block", "profile_not_found", "unauthorized"]);
}

export async function unblockProfile(blockedId: string): Promise<UnblockResult> {
  const status = await runMutation(api.social.unblock, { profileId: blockedId }, "unblockProfile");
  return pick(status, ["unauthorized"]);
}

export async function muteProfile(mutedId: string): Promise<MuteResult> {
  const status = await runMutation(api.social.mute, { profileId: mutedId }, "muteProfile");
  return pick(status, ["already_muting", "cannot_self_mute", "profile_not_found", "unauthorized"]);
}

export async function unmuteProfile(mutedId: string): Promise<UnmuteResult> {
  const status = await runMutation(api.social.unmute, { profileId: mutedId }, "unmuteProfile");
  return pick(status, ["unauthorized"]);
}

/** Whether the signed-in user blocks `otherId`. False when signed out. */
export async function isBlocking(otherId: string): Promise<boolean> {
  return await readQuery(api.social.isBlocking, { profileId: otherId }, "isBlocking");
}

/** Everyone the signed-in user blocks. */
export async function getBlockedProfileIds(): Promise<string[]> {
  return await readQuery(api.social.myBlockedIds, {}, "getBlockedProfileIds");
}
