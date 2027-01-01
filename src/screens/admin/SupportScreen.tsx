"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Dialog } from "@/components/Collections";
import { Icon } from "@/components/Icon";
import { getErrorMessage } from "@/lib/api";
import * as support from "@/lib/api/endpoints/support";
import { useApiResource } from "@/lib/hooks";
import { toast } from "@/lib/store/toast";
import { cn } from "@/lib/utils";
import { Button } from "./primitives";
import { ISSUE_TYPES, PRIORITIES, TICKET_SAVED, isWebLink } from "./ReportIssueDialog";
import { SupportReport, TOPICS, type Topic } from "./SupportReport";
import {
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
          <Button variant="secondary" onClick={() => setConfirming(false)}>
            Cancel
          </Button>
          <Button
            variant="danger"
            loading={busy}
            onClick={() =>
              void run(async () => {
                await support.remove(ticket.ticketId);
                return "Ticket deleted";
              })
            }
          >
            Delete
          </Button>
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
          <Button variant="secondary" disabled={busy} onClick={() => setConfirming(true)} className="mr-auto text-error-ink">
            Delete
          </Button>
          {!ticket.jiraKey && (
            <Button loading={busy} loadingLabel="Sending…" onClick={() => void resend()}>
              Resend to Jira
            </Button>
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
  /** The topic of the report being written; null on the Support home. */
  const [reporting, setReporting] = useState<Topic | null>(null);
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

  if (reporting)
    return (
      <div className="flex flex-col gap-4">
        <PageHeader title="Report an issue" subtitle="Tell us what happened and where you saw it." />
        <SupportReport
          initialTopic={reporting}
          onBack={() => {
            setReporting(null);
            refetch();
          }}
        />
      </div>
    );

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
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 py-4">
      <div>
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-text-secondary">Workspace / Support</p>
        <h1 className="mt-1 text-4xl font-extrabold leading-tight tracking-tight text-brand-navy">Support</h1>
        <p className="text-sm text-text-secondary">Report a problem or ask for help.</p>
      </div>

      <section className="relative isolate overflow-hidden rounded-3xl bg-gradient-to-br from-primary to-primary-hover px-6 py-7 text-white sm:px-9 sm:py-9">
        <span aria-hidden className="pointer-events-none absolute -right-8 top-1/2 -z-10 -translate-y-1/2 -rotate-12 text-accent opacity-10">
          <Icon name="lifebuoy" size={220} />
        </span>
        <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-accent">Help center</p>
        <h2 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-4xl">What can we help with?</h2>
        <p className="mt-2 text-sm text-white/85">Tell us what happened and where you saw it.</p>
        <Button variant="secondary" onClick={() => setReporting("bug")} className="mt-5 min-h-11 border-white bg-white px-5 text-brand-navy hover:bg-white/90">
          Report an issue <span aria-hidden>→</span>
        </Button>
      </section>

      <section aria-labelledby="support-topics">
        <h2 id="support-topics" className="mb-2 text-sm font-bold text-text-primary">Choose a topic</h2>
        <ul className="grid gap-3 sm:grid-cols-3">
          {TOPICS.map((t) => (
            <li key={t.id}>
              <button type="button" onClick={() => setReporting(t.id)} className="grid size-full grid-cols-[2rem_1fr_auto] content-start items-center gap-x-3 rounded-2xl border border-border-default bg-white p-4 text-left hover:border-primary hover:bg-background-warm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
                <span className="row-span-2 grid size-8 place-items-center rounded-lg bg-accent-soft text-accent-ink sm:row-span-1">
                  <Icon name={t.icon} size={16} />
                </span>
                <span className="col-start-2 text-sm font-bold text-text-primary max-sm:text-base sm:col-span-3 sm:col-start-1 sm:row-start-2 sm:mt-2">{t.label}</span>
                <span className="col-start-2 text-xs text-text-secondary max-sm:text-sm sm:col-span-3 sm:col-start-1 sm:row-start-3">{t.blurb}</span>
                <span aria-hidden className="col-start-3 row-span-2 row-start-1 text-brand-navy sm:row-span-1">
                  →
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      <h2 className="mt-2 text-sm font-bold text-text-primary">Your reports</h2>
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
            <Button variant="secondary" loading={resending} loadingLabel="Resending…" onClick={() => void resendAll()} className="ml-auto">
              Resend all failed
            </Button>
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
    </div>
  );
}
