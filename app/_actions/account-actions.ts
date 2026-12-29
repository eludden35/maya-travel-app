"use server";

import { clearAuthCookies } from "@convex-dev/auth/ssr";
import { redirect } from "next/navigation";

import { deleteAccount } from "@/lib/account";
import { forgetInvite } from "@/lib/auth-flow";
import { authCookieOptions, nextCookieStore } from "@/lib/convex/auth";

export type DeleteAccountState = { error: string | null };

/** Deletes the account and signs this browser out. */
export async function deleteAccountAction(
  _previous: DeleteAccountState,
  formData: FormData,
): Promise<DeleteAccountState> {
  const confirm = formData.get("confirm");
  const result = await deleteAccount(typeof confirm === "string" ? confirm : "");
  if (!result.ok) return { error: COPY[result.error] };
  await clearAuthCookies(await nextCookieStore(), authCookieOptions);
  await forgetInvite();
  redirect("/goodbye");
}

const COPY = {
  wrong_handle: "That isn't your handle. Type it exactly to go ahead.",
  unsettled_balance: "One of your trips isn't settled yet. Settle up there first.",
  unauthorized: "Your session ended. Sign in again to keep going.",
  unknown: "Something went wrong, so nothing was deleted. Please try again.",
} as const;
