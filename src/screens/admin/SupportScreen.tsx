"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Dialog } from "@/components/Collections";
import { getErrorMessage } from "@/lib/api";
import * as support from "@/lib/api/endpoints/support";
import { useApiResource } from "@/lib/hooks";
import { toast } from "@/lib/store/toast";
import { cn } from "@/lib/utils";
import { ISSUE_TYPES, PRIORITIES, ReportIssueDialog, TICKET_SAVED, isWebLink } from "./ReportIssueDialog";
import {
  BTN_DANGER,
  BTN_DARK,
  BTN_LIGHT,
  CARD,
  Chip,
  EmptyNote,
  Loading,
  PageHeader,
  Pagination,
  Segmented,
  usePagination,
} from "./ui";

type View = "mine" | "all";

const when = (iso: string) => new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
const reporterName = (t: support.SupportTicket) => t.reporterName || t.reporter?.name || t.reporter?.email || "–";

const PRIORITY_STYLE: Record<support.TicketPriority, string> = {
  critical: "bg-error-red/10 text-error-ink",
  high: "bg-accent-soft text-accent-ink",
  medium: "bg-navy-soft text-text-primary",
  low: "bg-navy-soft text-text-secondary",
};

function Badge({ className, children }: { className: string; children: ReactNode }) {
  return (
    <span className={cn("inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold", className)}>
      {children}
    </span>
  );
}

/** A link only for web addresses: ticket fields are typed by people, so never trust other schemes. */
function WebLink({ href, children }: { href: string; children: ReactNode }) {
  return isWebLink(href) ? (
    <a href={href} target="_blank" rel="noreferrer" className="break-all text-brand-navy underline">
      {children}
    </a>
  ) : (
    <span className="break-all">{children}</span>
  );
}

function TicketStatus({ ticket }: { ticket: support.SupportTicket }) {
  if (ticket.jiraKey)
    return ticket.jiraUrl ? (
      <WebLink href={ticket.jiraUrl}>{ticket.jiraKey}</WebLink>
    ) : (
      <span className="font-semibold">{ticket.jiraKey}</span>
    );
  return ticket.status === "pending" ? (
    <Badge className="bg-navy-soft text-text-secondary">Pending</Badge>
  ) : (
    <Badge className="bg-error-red/10 text-error-ink">Not in Jira</Badge>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-[11px] text-text-secondary">{label}</dt>
      <dd className="text-sm text-text-primary">{children}</dd>
    </div>
  );
}

/** Full ticket, with "Resend to Jira" and "Delete" in the all-tickets view. */
function TicketDialog({
  ticket,
  admin,
  onClose,
  onChanged,
}: {
  ticket: support.SupportTicket;
  admin: boolean;
  onClose: () => void;
  onChanged: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);

  async function run(action: () => Promise<string>) {
    setBusy(true);
    try {
      toast.success(await action());
      onClose();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusy(false);
      onChanged();
    }
  }

  const resend = () =>
    run(async () => {
      const t = await support.retry(ticket.ticketId);
      if (!t.jiraKey) throw new Error("Jira still didn’t accept the ticket. Try again later.");
      return `Ticket created: ${t.jiraKey}`;
    });

  if (confirming) {
    return (
      <Dialog title="Delete this ticket?" role="alertdialog" onClose={() => setConfirming(false)} className="md:max-w-md">
        <p className="text-sm text-text-secondary">
          This removes “{ticket.title}” from our system only.
          {ticket.jiraKey ? ` The Jira issue ${ticket.jiraKey} stays.` : " It has no Jira issue, so no copy is left."}
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={() => setConfirming(false)} className={BTN_LIGHT}>
            Cancel
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              void run(async () => {
                await support.remove(ticket.ticketId);
                return "Ticket deleted";
              })
            }
            className={BTN_DANGER}
          >
            Delete
          </button>
        </div>
      </Dialog>
    );
  }

  return (
    <Dialog title={ticket.title} onClose={onClose} className="md:max-w-2xl">
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Field label="Jira">
          <TicketStatus ticket={ticket} />
        </Field>
        <Field label="Type">{ISSUE_TYPES[ticket.issueType] ?? ticket.issueType}</Field>
        <Field label="Priority">{PRIORITIES[ticket.priority] ?? ticket.priority}</Field>
        <Field label="Reported by">{reporterName(ticket)}</Field>
        <Field label="Page or feature">{ticket.pageOrFeature || "–"}</Field>
        <Field label="Created">{when(ticket.createdAt)}</Field>
      </dl>
      <p className="mt-4 whitespace-pre-wrap break-words rounded-xl bg-navy-soft p-3 text-sm text-text-primary">
        {ticket.description}
      </p>
      {!!(ticket.attachments?.length || ticket.referenceUrls?.length) && (
        <ul className="mt-3 space-y-1 text-xs">
          {ticket.attachments?.map((a) => (
            <li key={a.url}>
              <WebLink href={a.url}>{a.name || a.url}</WebLink>
            </li>
          ))}
          {ticket.referenceUrls?.map((u) => (
            <li key={u}>
              <WebLink href={u}>{u}</WebLink>
            </li>
          ))}
        </ul>
      )}
      {admin && ticket.jiraError && (
        <p className="mt-3 break-words text-xs text-error-ink">Jira said: {ticket.jiraError}</p>
      )}
      {admin && (
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button type="button" disabled={busy} onClick={() => setConfirming(true)} className={cn(BTN_LIGHT, "mr-auto text-error-ink")}>
            Delete
          </button>
          {!ticket.jiraKey && (
            <button type="button" disabled={busy} onClick={() => void resend()} className={BTN_DARK}>
              {busy ? "Sending…" : "Resend to Jira"}
            </button>
          )}
        </div>
      )}
    </Dialog>
  );
}

export function SupportScreen() {
  const [view, setView] = useState<View>("mine");
  const [failedOnly, setFailedOnly] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [reporting, setReporting] = useState(false);
  const [resending, setResending] = useState(false);
  const admin = view === "all";

  const res = useApiResource(async () => {
    const tickets = admin ? await support.all(failedOnly ? "failed" : undefined) : await support.mine();
    return { view, tickets };
  }, [view, failedOnly]);
  const { refetch } = res;

  useEffect(() => {
    window.addEventListener(TICKET_SAVED, refetch);
    return () => window.removeEventListener(TICKET_SAVED, refetch);
  }, [refetch]);

  // Don't show one view's rows under the other's tab while the next one loads.
  const tickets = res.data?.view === view ? res.data.tickets : [];
  const pg = usePagination(tickets, `${view}:${failedOnly}`, 25);
  const open = tickets.find((t) => t.ticketId === openId);

  async function resendAll() {
    setResending(true);
    try {
      const results = await support.retryFailed();
      const created = results.filter((t) => t.jiraKey).length;
      const left = results.length - created;
      if (!results.length) toast.success("Nothing to resend");
      else if (left) toast.error(`${created} sent to Jira, ${left} still failing`);
      else toast.success(`${created} sent to Jira`);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setResending(false);
      refetch();
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Support"
        subtitle="Reported issues. Each one is turned into a Jira issue on the NLA board."
        actions={
          <button type="button" onClick={() => setReporting(true)} className={BTN_DARK}>
            Report an issue
          </button>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <Segmented
          label="Which tickets"
          value={view}
          onChange={setView}
          options={[
            { value: "mine", label: "My tickets" },
            { value: "all", label: "All tickets" },
          ]}
        />
        {admin && (
          <>
            <Chip on={failedOnly} onClick={() => setFailedOnly((f) => !f)}>
              Only failed
            </Chip>
            <button type="button" disabled={resending} onClick={() => void resendAll()} className={cn(BTN_LIGHT, "ml-auto")}>
              {resending ? "Resending…" : "Resend all failed"}
            </button>
          </>
        )}
      </div>

      {res.error && (
        <p role="alert" className="text-sm text-error-ink">
          {res.error}{" "}
          <button type="button" onClick={refetch} className="underline">
            Try again
          </button>
        </p>
      )}

      {res.isLoading && !tickets.length ? (
        <Loading label="Loading tickets" />
      ) : !tickets.length ? (
        !res.error && <EmptyNote>{failedOnly && admin ? "No failed tickets." : "No tickets yet."}</EmptyNote>
      ) : (
        <div className={cn(CARD, "overflow-x-auto")}>
          <table className="w-full min-w-[640px] text-left text-[13px]">
            <thead className="border-b border-border-divider text-xs text-text-secondary">
              <tr>
                <th className="py-2 pr-3 font-medium">Title</th>
                <th className="py-2 pr-3 font-medium">Type</th>
                <th className="py-2 pr-3 font-medium">Priority</th>
                <th className="py-2 pr-3 font-medium">Jira</th>
                {admin && <th className="py-2 pr-3 font-medium">Reported by</th>}
                <th className="py-2 font-medium">Created</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-divider">
              {pg.pageItems.map((t) => (
                <tr key={t.ticketId}>
                  <td className="max-w-[320px] py-2 pr-3">
                    <button type="button" onClick={() => setOpenId(t.ticketId)} className="max-w-full truncate text-left font-medium text-brand-navy hover:underline">
                      {t.title}
                    </button>
                  </td>
                  <td className="whitespace-nowrap py-2 pr-3">{ISSUE_TYPES[t.issueType] ?? t.issueType}</td>
                  <td className="py-2 pr-3">
                    <Badge className={PRIORITY_STYLE[t.priority] ?? "bg-navy-soft"}>{PRIORITIES[t.priority] ?? t.priority}</Badge>
                  </td>
                  <td className="py-2 pr-3">
                    <TicketStatus ticket={t} />
                  </td>
                  {admin && <td className="max-w-[180px] truncate py-2 pr-3">{reporterName(t)}</td>}
                  <td className="whitespace-nowrap py-2 text-text-secondary">{when(t.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <Pagination p={pg} label="tickets" sizes={[10, 25, 50]} className="mt-3" />
        </div>
      )}

      {open && <TicketDialog ticket={open} admin={admin} onClose={() => setOpenId(null)} onChanged={refetch} />}
      {reporting && <ReportIssueDialog page="" onClose={() => setReporting(false)} />}
    </div>
  );
}
