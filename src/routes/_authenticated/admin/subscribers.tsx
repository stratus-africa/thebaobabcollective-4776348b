import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { adminListSubscribers } from "@/lib/admin.functions";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Download, Mail } from "lucide-react";

export const Route = createFileRoute("/_authenticated/admin/subscribers")({
  component: SubscribersAdmin,
});

function SubscribersAdmin() {
  const fn = useServerFn(adminListSubscribers);
  const { data, isLoading } = useQuery({ queryKey: ["admin-subs"], queryFn: () => fn() });

  const exportCsv = () => {
    if (!data) return;
    const csv = "email,created_at\n" + data.map((s) => `${s.email},${s.created_at}`).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = "subscribers.csv"; a.click();
  };

  return (
    <div>
      <AdminPageHeader
        icon={Mail}
        title="Newsletter Subscribers"
        description={`${data?.length ?? 0} people have signed up for your newsletter.`}
      >
        <Button variant="outline" onClick={exportCsv} disabled={!data?.length}>
          <Download /> Export CSV
        </Button>
      </AdminPageHeader>
      <Card className="overflow-hidden rounded-lg shadow-none">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="pl-5">Email</TableHead>
              <TableHead className="pr-5">Subscribed</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading && (
              <TableRow>
                <TableCell colSpan={2} className="pl-5">
                  <Skeleton className="h-8 w-full" />
                </TableCell>
              </TableRow>
            )}
            {!isLoading && !data?.length && (
              <TableRow>
                <TableCell colSpan={2} className="py-10 text-center text-muted-foreground">
                  No subscribers yet.
                </TableCell>
              </TableRow>
            )}
            {data?.map((s) => (
              <TableRow key={s.id}>
                <TableCell className="pl-5 font-medium">{s.email}</TableCell>
                <TableCell className="pr-5 text-muted-foreground">
                  {new Date(s.created_at).toLocaleString()}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
