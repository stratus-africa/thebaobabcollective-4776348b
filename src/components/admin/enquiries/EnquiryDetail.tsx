import { useId, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Archive, ArchiveRestore, Copy, Mail, Phone } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import {
  adminAddEnquiryNote,
  adminCompleteFollowUp,
  adminGetEnquiry,
  adminScheduleFollowUp,
  adminUpdateEnquiry,
  type EnquiryDetails,
} from "@/lib/enquiries.functions";
import { formatDay } from "@/lib/enquiry-trends";
import {
  PRIORITIES,
  PRIORITY_LABELS,
  STATUS_LABELS,
  WORKFLOW_STATUSES,
  readableReferral,
  toPriority,
  toStatus,
  type Priority,
  type WorkflowStatus,
} from "@/lib/enquiry-workflow";
import {
  FollowUpBadge,
  PriorityBadge,
  STATUS_COLOURS,
  StatusBadge,
  emailFailed,
  emailLabel,
} from "./EnquiryBadges";
import { formatDateTime, travellers } from "./EnquiryList";

/** Saves a change, then refreshes every screen that shows enquiry figures. */
function useEnquiryMutation<T>(save: (input: T) => Promise<unknown>, success: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: save,
    onSuccess: () => {
      toast.success(success);
      void qc.invalidateQueries({ queryKey: ["admin-dashboard"] });
      void qc.invalidateQueries({ queryKey: ["admin-enquiry-report"] });
      return qc.invalidateQueries({ queryKey: ["admin-enquiries"] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "The change could not be saved."),
  });
}

export function EnquiryDetail({
  id,
  today,
  onClose,
}: {
  id: string | undefined;
  today: string;
  onClose: () => void;
}) {
  const load = useServerFn(adminGetEnquiry);
  const query = useQuery({
    queryKey: ["admin-enquiries", "detail", id],
    queryFn: () => load({ data: { id: id ?? "" } }),
    enabled: Boolean(id),
  });
  const details = query.data;

  return (
    <Sheet open={Boolean(id)} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="w-full overflow-y-auto p-0 sm:w-[92vw] sm:max-w-4xl">
        <SheetHeader className="space-y-1 border-b p-5 pr-12 text-left">
          <SheetTitle className="break-words text-xl">
            {details?.enquiry.name ?? "Enquiry"}
          </SheetTitle>
          <SheetDescription>
            {details ? `Received ${formatDateTime(details.enquiry.created_at)}` : "Enquiry details"}
          </SheetDescription>
          {details && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              <StatusBadge value={details.enquiry.status} />
              <PriorityBadge value={details.enquiry.priority} />
              {details.enquiry.follow_up_on && (
                <FollowUpBadge dueOn={details.enquiry.follow_up_on} today={today} />
              )}
            </div>
          )}
        </SheetHeader>
        {query.isError ? (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 p-5 text-sm"
          >
            <span>This enquiry could not be loaded.</span>
            <Button variant="outline" size="sm" onClick={() => void query.refetch()}>
              Retry
            </Button>
          </div>
        ) : query.isPending ? (
          <div className="space-y-4 p-5">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-40 w-full" />
            <Skeleton className="h-40 w-full" />
          </div>
        ) : !details ? (
          <p className="p-5 text-sm text-muted-foreground">This enquiry could not be found.</p>
        ) : (
          <EnquiryBody key={details.enquiry.id} details={details} today={today} />
        )}
      </SheetContent>
    </Sheet>
  );
}

function EnquiryBody({ details, today }: { details: EnquiryDetails; today: string }) {
  const { enquiry, events, emails } = details;
  const update = useServerFn(adminUpdateEnquiry);
  const change = useEnquiryMutation(
    (patch: { status?: WorkflowStatus; priority?: Priority; archived?: boolean }) =>
      update({ data: { id: enquiry.id, ...patch } }),
    "Enquiry updated",
  );
  const status = toStatus(enquiry.status);
  const archived = Boolean(enquiry.archived_at);

  const copy = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(`${label} copied`);
    } catch {
      toast.error(`${label} could not be copied. Select it and copy it by hand.`);
    }
  };

  return (
    <div className="space-y-6 p-5">
      <div className="flex flex-wrap gap-2">
        <Button asChild size="sm">
          <a href={`mailto:${enquiry.email}?subject=${encodeURIComponent("Re: your enquiry")}`}>
            <Mail />
            Reply by email
          </a>
        </Button>
        <Button asChild size="sm" variant="outline">
          <a href={`tel:${enquiry.phone.replace(/[^\d+]/g, "")}`}>
            <Phone />
            Call
          </a>
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={() => void copy(enquiry.email, "Email address")}
        >
          <Copy />
          Copy email
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={() => void copy(enquiry.phone, "Phone number")}
        >
          <Copy />
          Copy phone
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={change.isPending}
          onClick={() => change.mutate({ archived: !archived })}
        >
          {archived ? <ArchiveRestore /> : <Archive />}
          {archived ? "Restore" : "Archive"}
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="detail-status">Status</Label>
          <Select
            value={status}
            disabled={change.isPending}
            onValueChange={(v) => change.mutate({ status: v as WorkflowStatus })}
          >
            <SelectTrigger id="detail-status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {status === "handled" && (
                <SelectItem value="handled" disabled>
                  {STATUS_LABELS.handled}
                </SelectItem>
              )}
              {WORKFLOW_STATUSES.map((s) => (
                <SelectItem key={s} value={s}>
                  <span className="flex items-center gap-2">
                    <span className={`size-2 rounded-full ${STATUS_COLOURS[s].dot}`} />
                    {STATUS_LABELS[s]}
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="detail-priority">Priority</Label>
          <Select
            value={toPriority(enquiry.priority)}
            disabled={change.isPending}
            onValueChange={(v) => change.mutate({ priority: v as Priority })}
          >
            <SelectTrigger id="detail-priority">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PRIORITIES.map((p) => (
                <SelectItem key={p} value={p}>
                  {PRIORITY_LABELS[p]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid items-start gap-6 md:grid-cols-2">
        <Section title="Customer information">
          <Facts
            items={[
              ["Email", enquiry.email],
              ["Phone", enquiry.phone],
              ["Heard about us", readableReferral(enquiry.referral_source)],
              ["Newsletter", enquiry.subscribe_newsletter ? "Asked to subscribe" : null],
              ["Sent from page", enquiry.source_url],
            ]}
          />
        </Section>
        <Section title="Travel requirements">
          <Facts
            items={[
              ["Destination", enquiry.destination],
              ["Travel dates", enquiry.travel_dates],
              ["Travellers", travellers(enquiry.adults, enquiry.children)],
              ["Budget", enquiry.budget],
              ["Trip type", enquiry.trip_type],
              ["Accommodation", enquiry.accommodation_style],
              ["Experiences", enquiry.experiences?.join(", ") || null],
            ]}
          />
        </Section>
      </div>

      <Section title="Enquiry message">
        {enquiry.subject && <p className="mb-2 text-sm font-medium">{enquiry.subject}</p>}
        <p className="whitespace-pre-wrap break-words text-sm">{enquiry.message}</p>
      </Section>

      <div className="grid items-start gap-6 md:grid-cols-2">
        <FollowUps details={details} today={today} />
        <Notes details={details} />
      </div>

      <div className="grid items-start gap-6 md:grid-cols-2">
        <Section title="Status history">
          <Timeline
            items={[
              ...events.map((e) => ({ id: e.id, at: e.created_at, text: describeEvent(e) })),
              { id: "received", at: enquiry.created_at, text: "Enquiry received" },
            ]}
          />
        </Section>
        <Section title="Email notification history">
          {emails === null ? (
            <Empty>Email history could not be loaded. Refresh the page to try again.</Empty>
          ) : emails.length === 0 ? (
            <Empty>No notification email was recorded for this enquiry.</Empty>
          ) : (
            <Timeline
              items={emails.map((e, i) => ({
                id: `${e.created_at}-${i}`,
                at: e.created_at,
                text: emailLabel(e.status),
                failed: emailFailed(e.status),
                note: e.error_message ? `Reason: ${e.error_message}` : null,
              }))}
            />
          )}
        </Section>
      </div>
    </div>
  );
}

function FollowUps({ details, today }: { details: EnquiryDetails; today: string }) {
  const { enquiry, followUps } = details;
  const open = followUps.find((f) => !f.completed_at);
  const done = followUps.filter((f) => f.completed_at);
  const [dueOn, setDueOn] = useState(open?.due_on ?? "");
  const [outcome, setOutcome] = useState("");
  const schedule = useServerFn(adminScheduleFollowUp);
  const complete = useServerFn(adminCompleteFollowUp);
  const save = useEnquiryMutation(
    (day: string) => schedule({ data: { enquiryId: enquiry.id, dueOn: day } }),
    "Follow-up saved",
  );
  const finish = useEnquiryMutation(
    (input: { id: string; outcome: string }) => complete({ data: input }),
    "Follow-up completed",
  );

  return (
    <Section title="Follow-ups">
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate(dueOn);
        }}
      >
        <div className="min-w-36 flex-1 space-y-1.5">
          <Label htmlFor="follow-up-date">{open ? "Due date" : "Next follow-up"}</Label>
          <Input
            id="follow-up-date"
            type="date"
            required
            min={open && open.due_on < today ? undefined : today}
            value={dueOn}
            onChange={(e) => setDueOn(e.target.value)}
          />
        </div>
        <Button
          type="submit"
          variant="outline"
          disabled={save.isPending || !dueOn || dueOn === open?.due_on}
        >
          {open ? "Change date" : "Schedule"}
        </Button>
      </form>
      {open && (
        <form
          className="mt-4 space-y-1.5"
          onSubmit={(e) => {
            e.preventDefault();
            finish.mutate(
              { id: open.id, outcome },
              {
                onSuccess: () => {
                  setOutcome("");
                  setDueOn("");
                },
              },
            );
          }}
        >
          <Label htmlFor="follow-up-outcome">Outcome</Label>
          <Textarea
            id="follow-up-outcome"
            required
            maxLength={2000}
            rows={2}
            value={outcome}
            onChange={(e) => setOutcome(e.target.value)}
            placeholder="What happened when you followed up?"
          />
          <Button type="submit" size="sm" disabled={finish.isPending || !outcome.trim()}>
            Mark as completed
          </Button>
        </form>
      )}
      <h4 className="mb-2 mt-5 text-xs font-medium text-muted-foreground">Completed follow-ups</h4>
      {done.length === 0 ? (
        <Empty>None yet.</Empty>
      ) : (
        <Timeline
          items={done.map((f) => ({
            id: f.id,
            at: f.completed_at ?? f.created_at,
            text: f.outcome ?? "",
            note: `Was due ${formatDay(f.due_on, true)}`,
          }))}
        />
      )}
    </Section>
  );
}

function Notes({ details }: { details: EnquiryDetails }) {
  const [note, setNote] = useState("");
  const add = useServerFn(adminAddEnquiryNote);
  const save = useEnquiryMutation(
    (text: string) => add({ data: { enquiryId: details.enquiry.id, note: text } }),
    "Note added",
  );
  return (
    <Section title="Internal notes">
      <form
        className="space-y-1.5"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate(note, { onSuccess: () => setNote("") });
        }}
      >
        <Label htmlFor="enquiry-note">Add a note</Label>
        <Textarea
          id="enquiry-note"
          required
          maxLength={4000}
          rows={3}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Only you can see this. It is never sent to the customer."
        />
        <Button type="submit" size="sm" disabled={save.isPending || !note.trim()}>
          Add note
        </Button>
      </form>
      <div className="mt-5">
        {details.notes.length === 0 ? (
          <Empty>No notes yet.</Empty>
        ) : (
          <Timeline
            items={details.notes.map((n) => ({ id: n.id, at: n.created_at, text: n.note }))}
          />
        )}
      </div>
    </Section>
  );
}

function describeEvent(e: { kind: string; from_value: string; to_value: string }) {
  if (e.kind === "archive") return e.to_value === "archived" ? "Archived" : "Restored from archive";
  if (e.kind === "priority") {
    return `Priority changed from ${PRIORITY_LABELS[toPriority(e.from_value)]} to ${PRIORITY_LABELS[toPriority(e.to_value)]}`;
  }
  return `Status changed from ${STATUS_LABELS[toStatus(e.from_value)]} to ${STATUS_LABELS[toStatus(e.to_value)]}`;
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="min-w-0 rounded-lg border p-4">
      <h3 id={id} className="mb-3 text-sm font-semibold">
        {title}
      </h3>
      {children}
    </section>
  );
}

const Empty = ({ children }: { children: ReactNode }) => (
  <p className="text-sm text-muted-foreground">{children}</p>
);

function Facts({ items }: { items: [string, string | null][] }) {
  const given = items.filter(([, value]) => value);
  if (!given.length) return <Empty>Nothing was given.</Empty>;
  return (
    <dl className="space-y-2 text-sm">
      {given.map(([label, value]) => (
        <div key={label} className="grid grid-cols-[7.5rem_minmax(0,1fr)] gap-3">
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="break-words">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Timeline({
  items,
}: {
  items: { id: string; at: string; text: string; note?: string | null; failed?: boolean }[];
}) {
  return (
    <ol className="space-y-3 border-l pl-4 text-sm">
      {items.map((item) => (
        <li key={item.id} className="relative">
          <span
            className={`absolute -left-[1.3rem] top-1.5 size-2 rounded-full ${item.failed ? "bg-destructive" : "bg-primary"}`}
          />
          <p
            className={`whitespace-pre-wrap break-words ${item.failed ? "font-medium text-destructive" : ""}`}
          >
            {item.text}
          </p>
          {item.note && <p className="break-words text-xs text-muted-foreground">{item.note}</p>}
          <p className="text-xs text-muted-foreground">{formatDateTime(item.at)}</p>
        </li>
      ))}
    </ol>
  );
}
