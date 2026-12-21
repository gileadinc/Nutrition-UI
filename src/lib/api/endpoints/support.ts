import { authHeader } from "@/lib/auth/session";
import { withRecaptcha } from "@/lib/recaptcha";
import { apiClient } from "../client";
import { toQuery } from "./query";

/** "Report an issue": each ticket is saved and a Jira issue is created for it (`/api/support/tickets`). */

export type IssueType = "bug" | "task" | "feature_request" | "question";
export type TicketPriority = "critical" | "high" | "medium" | "low";
export type TicketStatus = "created" | "failed" | "pending";

export interface TicketAttachment {
  url: string;
  name?: string;
}

export interface NewTicket {
  source: "forkthis_admin";
  issueType: IssueType;
  priority: TicketPriority;
  title: string;
  description: string;
  pageOrFeature?: string;
  reporterName?: string;
  attachments?: TicketAttachment[];
  referenceUrls?: string[];
}

export interface SupportTicket extends Omit<NewTicket, "source"> {
  ticketId: string;
  status: TicketStatus;
  source: string;
  reporter?: { userId?: string | null; email?: string | null; name?: string | null } | null;
  jiraKey?: string | null;
  jiraUrl?: string | null;
  jiraError?: string | null;
  createdAt: string;
}

const MINE = "/api/support/tickets";
const ALL = "/api/admin/support/tickets";
const one = (id: string) => `${ALL}/${encodeURIComponent(id)}`;
/** Creating the Jira issue can take a while; giving up early invites a duplicate. */
const SLOW = 30000;

export const submit = (ticket: NewTicket) =>
  withRecaptcha("support_ticket", (recaptchaToken) =>
    apiClient.post<SupportTicket>(MINE, { ...ticket, recaptchaToken }, { headers: authHeader(), timeoutMs: SLOW }),
  );
export const mine = () => apiClient.get<SupportTicket[]>(MINE, { headers: authHeader() });
export const all = (status?: TicketStatus) =>
  apiClient.get<SupportTicket[]>(`${ALL}${toQuery({ status })}`, { headers: authHeader() });
export const retry = (id: string) =>
  apiClient.post<SupportTicket>(`${one(id)}/retry`, undefined, { headers: authHeader(), timeoutMs: SLOW });
export const retryFailed = () =>
  apiClient.post<SupportTicket[]>(`${ALL}/retry-failed`, undefined, { headers: authHeader(), timeoutMs: SLOW });
export const remove = (id: string) => apiClient.delete<SupportTicket>(one(id), { headers: authHeader() });
