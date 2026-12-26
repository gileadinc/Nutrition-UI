/** Product feedback with optional follow-up consent (backend docs/feedback.md, NLA-184). Every call needs a sign-in. */
import { apiClient } from "../client";
import { authHeader } from "@/lib/auth/session";

export type FeedbackCategory = "bug" | "idea" | "content" | "praise" | "other";
export type FeedbackStatus = "new" | "reviewed" | "followed_up" | "closed";

export interface Feedback {
  feedbackId: string;
  category: FeedbackCategory;
  message: string;
  rating: number | null;
  screen: string | null;
  appVersion: string | null;
  platform: string;
  /** Contact details are only here while the author agrees to be contacted. */
  followUp: { consent: boolean; contactEmail: string | null; contactPhone: string | null };
  status: FeedbackStatus;
  adminNotes: string | null;
  createdAt: string;
}

export interface FeedbackInput {
  message: string;
  category: FeedbackCategory;
  screen?: string;
  rating?: number;
  followUpConsent: boolean;
  /** Only with consent; the account email is used when left out. */
  contactEmail?: string;
  contactPhone?: string;
}

/** `X-Platform` saves where the feedback came from; the API's CORS preflight lists it. */
const headers = () => ({ ...authHeader(), "X-Platform": "web" });

export const send = (body: FeedbackInput) => apiClient.post<Feedback>("/api/feedback", body, { headers: headers() });
export const listMine = () => apiClient.get<Feedback[]>("/api/feedback", { headers: headers() });
export const withdrawConsent = (id: string) =>
  apiClient.patch<Feedback>(`/api/feedback/${encodeURIComponent(id)}/follow-up`, { followUpConsent: false }, { headers: headers() });

export const adminList = () => apiClient.get<Feedback[]>("/api/admin/feedback", { headers: authHeader() });
export const adminUpdate = (id: string, body: { status?: FeedbackStatus; adminNotes?: string | null }) =>
  apiClient.patch<Feedback>(`/api/admin/feedback/${encodeURIComponent(id)}`, body, { headers: authHeader() });
