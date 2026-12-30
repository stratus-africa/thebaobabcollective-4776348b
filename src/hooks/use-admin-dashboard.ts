import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { adminDashboard } from "@/lib/dashboard.functions";
import { localToday } from "@/lib/enquiry-trends";

/** Dashboard figures, shared by the dashboard and the menu badges. */
export function useAdminDashboard() {
  const load = useServerFn(adminDashboard);
  const today = localToday();
  return useQuery({
    queryKey: ["admin-dashboard", today],
    queryFn: () => load({ data: { today } }),
    staleTime: 30_000,
  });
}
