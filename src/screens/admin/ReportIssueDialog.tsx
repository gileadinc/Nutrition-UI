"use client";

import { useState, type FormEvent } from "react";
import { Dialog } from "@/components/Collections";
import { getErrorMessage, isApiError } from "@/lib/api";
import * as support from "@/lib/api/endpoints/support";
import { lastFailedRequestId } from "@/lib/api/requestRef";
import { BTN_DARK, BTN_LIGHT, FIELD } from "./ui";

export const ISSUE_TYPES: Record<support.IssueType, string> = {
  bug: "Bug",
  task: "Task",
  feature_request: "Feature request",
  question: "Question",
};
export const PRIORITIES: Record<support.TicketPriority, string> = {
  critical: "Critical",
  high: "High",
  medium: "Medium",
  low: "Low",
};

/** Fired on `window` once a ticket is saved, so an open ticket list can reload. */
export const TICKET_SAVED = "forkthis:ticket-saved";

const MAX_TITLE = 200;
/** The API allows 10,000; the rest is room for the request reference added on send. */
const MAX_DESCRIPTION = 9900;
const LABEL = "mb-1 block text-xs font-semibold text-text-primary";

export const isWebLink = (value: string) => /^https?:\/\/\S+$/i.test(value);

/** One link per line; `bad` is the first line that isn't a web address. */
export function parseLinks(text: string): { links: string[]; bad: string | null } {
  const links = text.split("\n").map((l) => l.trim()).filter(Boolean);
  return { links, bad: links.find((l) => !isWebLink(l)) ?? null };
}

const fileName = (url: string) => url.split("?")[0].split("/").filter(Boolean).pop() ?? "attachment";

/** `null` when the ticket was saved but has no Jira issue yet. */
type Sent = { key: string; url?: string | null } | null;

export function ReportIssueDialog({ page, onClose }: { page: string; onClose: () => void }) {
  const [form, setForm] = useState(() => ({
    issueType: "bug" as support.IssueType,
    priority: "medium" as support.TicketPriority,
    title: "",
    description: "",
    pageOrFeature: page,
    reporterName: "",
    attachments: "",
    // Path only: query strings can hold emails and ids.
    referenceUrls: `${window.location.origin}${window.location.pathname}`,
    reference: lastFailedRequestId() ?? "",
  }));
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState<{ ticket: Sent } | null>(null);

  const set = (key: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  const done = (ticket: Sent) => {
    setSent({ ticket });
    window.dispatchEvent(new Event(TICKET_SAVED));
  };

  async function submit(e: FormEvent) {
    e.preventDefault();
    const files = parseLinks(form.attachments);
    const pages = parseLinks(form.referenceUrls);
    const bad = files.bad ?? pages.bad;
    if (!form.title.trim() || !form.description.trim()) return setError("Add a title and a description.");
    if (bad) return setError(`“${bad}” isn’t a web address. Links start with http:// or https://.`);
    if (files.links.length > 10 || pages.links.length > 10) return setError("Add no more than 10 links in each box.");

    const reference = form.reference.trim();
    setSending(true);
    setError("");
    try {
      const ticket = await support.submit({
        source: "forkthis_admin",
        issueType: form.issueType,
        priority: form.priority,
        title: form.title.trim(),
        description: reference ? `${form.description.trim()}\n\nRequest reference: ${reference}` : form.description.trim(),
        pageOrFeature: form.pageOrFeature.trim() || undefined,
        reporterName: form.reporterName.trim() || undefined,
        attachments: files.links.length ? files.links.map((url) => ({ url, name: fileName(url) })) : undefined,
        referenceUrls: pages.links.length ? pages.links : undefined,
      });
      done(ticket.status === "created" && ticket.jiraKey ? { key: ticket.jiraKey, url: ticket.jiraUrl } : null);
    } catch (err) {
      // 202 means it is saved: sending again would make a duplicate.
      if (isApiError(err) && err.status === 202) return done(null);
      const message = getErrorMessage(err);
      setError(
        isApiError(err) && err.kind === "timeout"
          ? `${message} It may already be saved, so check My tickets before sending again.`
          : message,
      );
    } finally {
      setSending(false);
    }
  }

  return (
    <Dialog title="Report an issue" onClose={onClose} lockBackdrop className="md:max-w-xl">
      {sent ? (
        <div role="status">
          <p className="rounded-xl bg-positive p-4 text-sm text-positive-ink">
            {sent.ticket ? (
              <>
                Ticket created:{" "}
                {sent.ticket.url && isWebLink(sent.ticket.url) ? (
                  <a href={sent.ticket.url} target="_blank" rel="noreferrer" className="font-semibold underline">
                    {sent.ticket.key}
                  </a>
                ) : (
                  <b>{sent.ticket.key}</b>
                )}
              </>
            ) : (
              "Ticket received, the team will follow up."
            )}
          </p>
          <div className="mt-5 flex justify-end">
            <button type="button" onClick={onClose} className={BTN_DARK}>
              Close
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={submit} noValidate className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <label>
              <span className={LABEL}>Type</span>
              <select value={form.issueType} onChange={set("issueType")} className={FIELD}>
                {Object.entries(ISSUE_TYPES).map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className={LABEL}>Priority</span>
              <select value={form.priority} onChange={set("priority")} className={FIELD}>
                {Object.entries(PRIORITIES).map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="block">
            <span className={LABEL}>Title</span>
            <input value={form.title} onChange={set("title")} maxLength={MAX_TITLE} required className={FIELD} />
          </label>
          <label className="block">
            <span className={LABEL}>Description</span>
            <textarea
              value={form.description}
              onChange={set("description")}
              maxLength={MAX_DESCRIPTION}
              required
              rows={6}
              placeholder={"Steps:\n1. Open …\n\nWhat you expected, and what happened instead."}
              className={`${FIELD} resize-y`}
            />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label>
              <span className={LABEL}>Page or feature</span>
              <input value={form.pageOrFeature} onChange={set("pageOrFeature")} maxLength={200} className={FIELD} />
            </label>
            <label>
              <span className={LABEL}>Your name (optional)</span>
              <input value={form.reporterName} onChange={set("reporterName")} autoComplete="name" className={FIELD} />
            </label>
          </div>
          <label className="block">
            <span className={LABEL}>Screenshot or file links (optional, one per line)</span>
            <textarea value={form.attachments} onChange={set("attachments")} rows={2} placeholder="https://…" className={FIELD} />
          </label>
          <label className="block">
            <span className={LABEL}>Related page links (optional, one per line)</span>
            <textarea value={form.referenceUrls} onChange={set("referenceUrls")} rows={2} className={FIELD} />
          </label>
          <label className="block">
            <span className={LABEL}>Error reference (optional)</span>
            <input value={form.reference} onChange={set("reference")} maxLength={80} placeholder="From an error message" className={FIELD} />
          </label>
          {error && (
            <p role="alert" className="text-sm text-error-ink">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={onClose} className={BTN_LIGHT}>
              Cancel
            </button>
            <button type="submit" disabled={sending} className={BTN_DARK}>
              {sending ? "Sending…" : "Send report"}
            </button>
          </div>
        </form>
      )}
    </Dialog>
  );
}
