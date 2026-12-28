"use client";

import { useId, useState } from "react";
import { Icon } from "@/components/Icon";
import { Sheet } from "@/components/Sheet/Sheet";
import { getErrorMessage, profileApi } from "@/lib/api";
import { useNavigate } from "@/lib/nav";
import { signOut, toast } from "@/lib/store";

const OUTLINE =
  "flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border border-border-default bg-white px-3 text-sm type-button tracking-normal transition-colors focus-visible:outline-2 focus-visible:outline-focus";

/** The profile's "Account" section: sign out, or delete the account after typing DELETE. */
export function AccountActions({ onSignOut }: { onSignOut: () => void }) {
  const [open, setOpen] = useState(false);
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const id = useId();
  const navigate = useNavigate();
  const confirmed = confirmation.trim() === "DELETE";

  const close = () => {
    if (busy) return;
    setOpen(false);
    setConfirmation("");
    setError("");
  };
  const remove = async () => {
    if (!confirmed || busy) return;
    setBusy(true);
    try {
      await profileApi.deleteAccount();
      await signOut();
      toast.success("Account deleted");
      navigate("/welcome");
    } catch (err) {
      setError(getErrorMessage(err));
      setBusy(false);
    }
  };

  return (
    <section aria-labelledby={`${id}-account`} className="min-w-0 border-t border-border-divider pt-6">
      <h2 id={`${id}-account`} className="text-lg type-display tracking-[-0.2px] text-brand-navy">
        Account
      </h2>
      <p className="mt-2 text-[0.84375rem] type-meta tracking-normal text-text-secondary">
        Manage your session and account data.
      </p>
      <div className="mt-[18px] flex flex-col gap-3">
        <button
          type="button"
          onClick={onSignOut}
          className={`${OUTLINE} text-brand-navy hover:border-brand-navy hover:bg-navy-soft`}
        >
          <Icon name="logout" size={17} color="currentColor" />
          Sign out
        </button>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className={`${OUTLINE} text-error-ink hover:border-error-red hover:bg-error-soft`}
        >
          <Icon name="trash" size={17} color="currentColor" />
          Delete account
        </button>
      </div>
      {open && (
        <Sheet labelledBy={`${id}-title`} closeLabel="Cancel account deletion" onClose={close}>
          <div className="pb-1 pt-6">
            <span className="flex size-12 items-center justify-center rounded-2xl bg-error-soft text-error-ink">
              <Icon name="trash" size={24} color="currentColor" />
            </span>
            <h2 id={`${id}-title`} className="mt-4 text-[1.5rem] type-display tracking-normal text-brand-navy">
              Delete Your Account?
            </h2>
            <p className="mt-3 text-sm leading-6 text-text-secondary">
              Deleting permanently removes your account, profile, saved food, recipes, logs and chats.
              This cannot be undone.
            </p>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                void remove();
              }}
              className="mt-5"
            >
              <label htmlFor={`${id}-confirm`} className="block text-sm type-section-title text-brand-navy">
                Type DELETE to confirm
              </label>
              <input
                id={`${id}-confirm`}
                value={confirmation}
                onChange={(event) => {
                  setConfirmation(event.target.value);
                  setError("");
                }}
                autoComplete="off"
                spellCheck={false}
                aria-describedby={error ? `${id}-error` : undefined}
                className="mt-2 h-12 w-full rounded-xl border border-border-default bg-white px-4 text-base text-text-primary focus:border-error-red focus:outline-2 focus:outline-focus"
              />
              {error && (
                <p id={`${id}-error`} role="alert" className="mt-3 text-sm text-error-ink">
                  {error}
                </p>
              )}
              <div className="mt-6 flex flex-col gap-3">
                <button
                  type="button"
                  onClick={close}
                  disabled={busy}
                  className="min-h-12 rounded-full bg-primary px-4 text-sm type-button text-white"
                >
                  Keep my account
                </button>
                <button
                  type="submit"
                  disabled={!confirmed || busy}
                  className="min-h-12 rounded-full border border-error-red px-4 text-sm type-button text-error-ink enabled:hover:bg-error-soft disabled:border-border-default disabled:bg-navy-soft disabled:text-text-secondary"
                >
                  {busy ? "Deleting…" : "Permanently delete account"}
                </button>
              </div>
            </form>
          </div>
        </Sheet>
      )}
    </section>
  );
}
