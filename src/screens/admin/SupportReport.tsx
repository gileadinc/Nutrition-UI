"use client";

import { useState, type FormEvent } from "react";
import { Icon, type IconName } from "@/components/Icon";
import { getErrorMessage, isApiError } from "@/lib/api";
import * as support from "@/lib/api/endpoints/support";
import { lastFailedRequestId } from "@/lib/api/requestRef";
import { toast } from "@/lib/store/toast";
import { cn } from "@/lib/utils";
import { Button } from "./primitives";
import { isWebLink, parseLinks, TICKET_SAVED } from "./ReportIssueDialog";
import { FIELD } from "./ui";
import { useRecaptchaPreload } from "@/lib/recaptcha";

export type Topic = "bug" | "error" | "help";
export const TOPICS: { id: Topic; label: string; blurb: string; icon: IconName; type: support.IssueType }[] = [
  { id: "bug", label: "Bug", blurb: "Something doesn’t work as expected.", icon: "flag", type: "bug" },
  { id: "error", label: "System error", blurb: "A page, upload, or job has failed.", icon: "alert", type: "bug" },
  { id: "help", label: "Help / Support", blurb: "Get help using the admin workspace.", icon: "info", type: "question" },
];
const IMPACT: [support.TicketPriority, string][] = [
  ["low", "It’s a small thing"],
  ["medium", "I can still work"],
  ["high", "It slows my work down"],
  ["critical", "I can’t continue"],
];
const LABEL = "block text-xs font-semibold text-text-primary";

export function SupportReport({ initialTopic, onBack }: { initialTopic: Topic; onBack: () => void }) {
  useRecaptchaPreload();
  const [topic, setTopic] = useState<Topic>(initialTopic);
  const [form, setForm] = useState(() => ({
    title: "",
    description: "",
    priority: "medium" as support.TicketPriority,
    page: "",
    name: "",
    attachments: "",
    reference: lastFailedRequestId() ?? "",
  }));
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  /** Set once the report is saved; `key` is the Jira issue when one was made straight away. */
  const [sent, setSent] = useState<{ reference: string; url?: string | null } | null>(null);
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const done = (reference: string, url?: string | null) => {
    setSent({ reference, url });
    window.dispatchEvent(new Event(TICKET_SAVED));
  };

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!form.title.trim() || !form.description.trim() || !form.page.trim()) return setError("Fill in the fields marked *.");
    const files = parseLinks(form.attachments);
    if (files.bad) return setError(`“${files.bad}” isn’t a web address. Links start with http:// or https://.`);
    if (files.links.length > 10) return setError("Add no more than 10 links.");

    const chosen = TOPICS.find((t) => t.id === topic)!;
    const extra = [topic === "error" && "Reported as: System error", form.reference.trim() && `Request reference: ${form.reference.trim()}`].filter(Boolean);
    setSending(true);
    setError("");
    try {
      const ticket = await support.submit({
        source: "forkthis_admin",
        issueType: chosen.type,
        priority: form.priority,
        title: form.title.trim(),
        description: [form.description.trim(), ...extra].join("\n\n"),
        pageOrFeature: form.page.trim(),
        reporterName: form.name.trim() || undefined,
        attachments: files.links.length ? files.links.map((url) => ({ url, name: url.split("?")[0].split("/").filter(Boolean).pop() ?? "attachment" })) : undefined,
      });
      done(ticket.jiraKey || ticket.ticketId, ticket.jiraUrl);
    } catch (err) {
      // 202 means it is saved: sending again would make a duplicate.
      if (isApiError(err) && err.status === 202) return done("");
      const message = getErrorMessage(err);
      setError(isApiError(err) && err.kind === "timeout" ? `${message} It may already be saved, so check My tickets before sending again.` : message);
    } finally {
      setSending(false);
    }
  }

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Reference copied");
    } catch {
      toast.error("Couldn’t copy. Select the reference and copy it yourself.");
    }
  };

  if (sent)
    return (
      <div role="status" className="max-w-3xl rounded-2xl border border-border-default bg-white p-6">
        <Icon name="checkCircle" size={22} className="text-brand-navy" />
        <h2 className="mt-2 text-lg font-bold text-brand-navy">Report received</h2>
        <p className="text-sm text-text-secondary">The team will follow up.</p>
        {sent.reference && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[var(--admin-icon-well)] px-4 py-3">
            <p className="text-xs text-text-secondary">
              Reference
              <span className="block text-sm font-bold text-brand-navy">
                {sent.url && isWebLink(sent.url) ? (
                  <a href={sent.url} target="_blank" rel="noreferrer" className="underline">
                    {sent.reference}
                  </a>
                ) : (
                  sent.reference
                )}
              </span>
            </p>
            <Button variant="secondary" size="sm" icon="copy" onClick={() => void copy(sent.reference)}>
              Copy reference
            </Button>
          </div>
        )}
        <Button className="mt-4" onClick={onBack}>
          Back to Support
        </Button>
      </div>
    );

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,720px)_260px]">
      <form onSubmit={submit} noValidate className="flex flex-col gap-4 rounded-2xl border border-border-default bg-white p-6">
        <div>
          <h2 className="text-lg font-bold text-brand-navy">Report details</h2>
          <p className="text-xs text-text-secondary">Fields marked * are required.</p>
        </div>
        <fieldset>
          <legend className={cn(LABEL, "mb-1")}>Issue type *</legend>
          <div className="flex flex-wrap gap-2">
            {TOPICS.map((t) => (
              <button key={t.id} type="button" aria-pressed={topic === t.id} onClick={() => setTopic(t.id)} className={cn("rounded-lg border px-3 py-2 text-xs font-semibold text-brand-navy", topic === t.id ? "border-brand-navy bg-[var(--admin-icon-well)]" : "border-border-default")}>
                {t.label}
              </button>
            ))}
          </div>
        </fieldset>
        <label className={LABEL}>
          Title *
          <input value={form.title} onChange={set("title")} maxLength={200} required className={cn(FIELD, "mt-1")} />
        </label>
        <label className={LABEL}>
          What happened? *
          <textarea value={form.description} onChange={set("description")} maxLength={9800} required rows={5} placeholder="What were you doing when it happened? What did you expect to happen?" className={cn(FIELD, "mt-1")} />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className={LABEL}>
            Impact *
            <select value={form.priority} onChange={set("priority")} className={cn(FIELD, "mt-1")}>
              {IMPACT.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </label>
          <label className={LABEL}>
            Page or feature *
            <input value={form.page} onChange={set("page")} maxLength={200} required placeholder="e.g. ForkStudio, Recipe editor, Sign-in" className={cn(FIELD, "mt-1")} />
          </label>
        </div>
        <details className="rounded-xl border border-border-default px-3 py-2">
          <summary className="cursor-pointer text-xs font-semibold text-brand-navy">More details (optional)</summary>
          <div className="mt-3 flex flex-col gap-3">
            <label className={LABEL}>
              Your name
              <input value={form.name} onChange={set("name")} autoComplete="name" className={cn(FIELD, "mt-1")} />
            </label>
            <label className={LABEL}>
              Screenshot or file links (one per line)
              <textarea value={form.attachments} onChange={set("attachments")} rows={2} placeholder="https://…" className={cn(FIELD, "mt-1")} />
            </label>
            <label className={LABEL}>
              Error reference
              <input value={form.reference} onChange={set("reference")} maxLength={80} placeholder="From an error message" className={cn(FIELD, "mt-1")} />
            </label>
          </div>
        </details>
        {error && (
          <div role="alert" className="rounded-xl bg-error-red/10 px-4 py-3">
            <p className="text-sm font-bold text-error-ink">Couldn’t send your report</p>
            <p className="text-xs text-text-primary">{error} Your details are still here.</p>
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" loading={sending} loadingLabel="Sending…">
            {error ? "Try again" : "Send report"}
          </Button>
          <Button variant="secondary" type="button" onClick={onBack}>
            Back to Support
          </Button>
        </div>
      </form>
      <aside className="rounded-2xl bg-[var(--admin-icon-well)] p-4 text-xs text-brand-navy">
        <Icon name="info" size={18} />
        <h2 className="mt-2 text-sm font-bold">What to include</h2>
        <ul className="mt-1 space-y-0.5">
          <li>What you clicked or tried</li>
          <li>What you expected to happen</li>
          <li>Any error message you saw</li>
        </ul>
        <p className="mt-3 text-text-secondary">Leave out passwords and personal data.</p>
      </aside>
    </div>
  );
}
