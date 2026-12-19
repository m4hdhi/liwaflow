"use client";

import { useEffect } from "react";

/** In a named group of details (one open at a time), a click on the open one's summary does nothing, so one always stays open. */
export function KeepOneOpen() {
  useEffect(() => {
    const keep = (event: MouseEvent) => {
      const summary = (event.target as Element | null)?.closest?.("summary");
      const details = summary?.parentElement;
      if (details instanceof HTMLDetailsElement && details.getAttribute("name") && details.open && details.querySelector(":scope > summary") === summary) event.preventDefault();
    };
    document.addEventListener("click", keep);
    return () => document.removeEventListener("click", keep);
  }, []);
  return null;
}
