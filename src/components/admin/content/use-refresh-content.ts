import { useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";

/** Refreshes everything that shows website content after a save, admin and public alike. */
export function useRefreshContent() {
  const qc = useQueryClient();
  return useCallback(async () => {
    const publicKeys = [
      "adventures-page",
      "destinations",
      "destination",
      "lodges",
      "lodge",
      "testimonials",
      "faqs",
    ];
    for (const key of ["admin-dashboard", "admin-destination", ...publicKeys]) {
      void qc.invalidateQueries({ queryKey: [key] });
    }
    await qc.invalidateQueries({ queryKey: ["admin", "content"] });
  }, [qc]);
}
