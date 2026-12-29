"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect } from "react";

import { usePlan } from "@/app/trips/_components/plan/use-plan";

const PAPER = ["bg-ember", "bg-ember-soft", "bg-map-water", "bg-stamp", "bg-success", "bg-warning"];
const BITS = Array.from({ length: 36 }, (_, i) => {
  // Fixed, not random: the same burst on the server and in every browser.
  const angle = (i / 36) * Math.PI * 2 + (i % 3) * 0.2;
  const reach = 120 + ((i * 53) % 140);
  return {
    x: Math.cos(angle) * reach,
    y: Math.sin(angle) * reach * 0.8 - 40,
    spin: ((i * 97) % 540) - 270,
    color: PAPER[i % PAPER.length]!,
    wide: i % 2 === 0,
    delay: 0.32 + (i % 6) * 0.015,
  };
});

/**
 * The moment a decision is locked: its ticket drops in, a postmark slams
 * down and paper flies. Everyone with the plan open sees it. It lasts under
 * two seconds and any tap or key ends it.
 */
export function LockCelebration() {
  const { justLocked, dismissLocked } = usePlan();

  useEffect(() => {
    if (justLocked === null) return;
    const timer = setTimeout(dismissLocked, 1900);
    const onKey = () => dismissLocked();
    window.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("keydown", onKey);
    };
  }, [justLocked, dismissLocked]);

  return (
    <>
      <p className="sr-only" role="status">
        {justLocked ? `Locked in: ${justLocked.choice} for ${justLocked.title}.` : ""}
      </p>
      <AnimatePresence>
        {justLocked ? (
          <motion.div
            key="lock"
            aria-hidden="true"
            onClick={dismissLocked}
            className="fixed inset-0 z-50 flex items-center justify-center bg-ink/60 p-6"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.25 } }}
          >
            <div className="relative">
              {BITS.map((bit, i) => (
                <motion.span
                  key={i}
                  className={`absolute top-1/2 left-1/2 rounded-[1px] ${bit.color} ${bit.wide ? "h-2 w-3" : "h-3 w-1.5"}`}
                  initial={{ x: 0, y: 0, opacity: 0, rotate: 0, scale: 0.4 }}
                  animate={{ x: bit.x, y: [0, bit.y, bit.y + 160], opacity: [0, 1, 1, 0], rotate: bit.spin, scale: 1 }}
                  transition={{ duration: 1.3, delay: bit.delay, ease: [0.2, 0.7, 0.3, 1] }}
                />
              ))}
              <motion.div
                initial={{ y: 90, rotate: 7, scale: 0.8, opacity: 0 }}
                animate={{ y: 0, rotate: 0, scale: 1, opacity: 1 }}
                transition={{ type: "spring", stiffness: 380, damping: 22, opacity: { duration: 0.12 } }}
              >
              {/* The postmark lands at 0.3s; the ticket takes the hit. */}
              <motion.div
                className="receipt-edge relative w-[min(20rem,80vw)] bg-paper px-6 pt-6 pb-8 text-center shadow-2xl"
                animate={{ x: [0, -7, 6, -3, 0], rotate: [0, -1.5, 1, 0, 0] }}
                transition={{ duration: 0.35, delay: 0.36, ease: "easeOut" }}
              >
                <p className="font-mono text-xs tracking-[0.2em] text-secondary uppercase">{justLocked.title}</p>
                <p className="mt-3 font-display text-3xl leading-tight text-balance break-words text-ink">
                  {justLocked.choice}
                </p>
                <motion.p
                  className="mx-auto mt-5 inline-block rounded border-[3px] border-ember-deep px-3 py-1 font-mono text-sm font-semibold tracking-[0.25em] text-ember-deep uppercase"
                  initial={{ scale: 3.2, rotate: -24, opacity: 0 }}
                  animate={{ scale: 1, rotate: -7, opacity: 1 }}
                  transition={{ type: "spring", stiffness: 520, damping: 17, delay: 0.3 }}
                >
                  Locked in
                </motion.p>
              </motion.div>
              </motion.div>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  );
}
