"use client";

import { useEffect } from "react";

/** Loads the scroll journey after the first screen has painted. */
export function Journey() {
  useEffect(() => {
    let stop: (() => void) | undefined;
    let gone = false;
    const start = () =>
      import("@/lib/journey").then(({ startJourney }) => {
        if (!gone) stop = startJourney();
      });
    if (document.readyState === "complete") start();
    else window.addEventListener("load", start, { once: true });
    return () => {
      gone = true;
      window.removeEventListener("load", start);
      stop?.();
    };
  }, []);
  return null;
}
