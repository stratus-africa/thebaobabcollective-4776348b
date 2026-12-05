import { createFileRoute } from "@tanstack/react-router";
import { PrivateTravelList } from "@/components/admin/PrivateTravelList";

import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { Plane as HeaderIcon } from "lucide-react";

export const Route = createFileRoute("/_authenticated/admin/private-travel")({
  component: PrivateTravelAdmin,
});

function PrivateTravelAdmin() {
  return (
    <div>
      <AdminPageHeader icon={HeaderIcon} title="Private Travel Requests" description="Bespoke private travel enquiries." />
      <PrivateTravelList />
    </div>
  );
}
