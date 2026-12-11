"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";

import { usePerfTier } from "@/hooks/use-perf-tier";

/** Ochiladigan qism: balandligi silliq o'sadi; zaif mashinada va harakat kamaytirilganda — birdan. */
export function Expand({ open, id, children }: { open: boolean; id?: string; children: React.ReactNode }) {
  const reduced = useReducedMotion();
  const tier = usePerfTier();
  const instant = reduced === true || tier === "low";
  return (
    <AnimatePresence initial={false}>
      {open ? (
        <motion.div
          id={id}
          className="overflow-hidden"
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: instant ? 0 : 0.28, ease: [0.22, 1, 0.36, 1] }}
        >
          {children}
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
