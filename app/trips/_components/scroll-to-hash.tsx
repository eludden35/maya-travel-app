"use client";

import { useEffect } from "react";

/**
 * The money streams in after the page does, so a link to one of its sections
 * (`?tab=money#settle-up`) arrives before its target. This finishes the jump.
 */
export function ScrollToHash() {
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (id) document.getElementById(id)?.scrollIntoView();
  }, []);
  return null;
}
