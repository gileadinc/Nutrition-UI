"use client";

/** "Add a restaurant" as a short guided conversation. The profile is kept in this browser. */

import { useState, type ReactNode } from "react";
import { Icon } from "@/components/Icon";
import { cn } from "@/lib/utils";
import { saveRestaurant } from "./promptSystem/restaurantStore";
import { StudioModal } from "./StudioModal";

const QUESTIONS = [
  { key: "name", label: "Restaurant name", ask: "Which restaurant are we adding?", help: "You can save the name now or set up a reference for its dish photos." },
  { key: "dish", label: "Dish", ask: "Which dish should the reference show?", help: "For example, a chicken sandwich or a burrito bowl." },
  { key: "foodType", label: "Food type", ask: "What type of food is it?", help: "For example burger, bowl, sandwich or salad. It sets the camera angle." },
  { key: "packaging", label: "Packaging", ask: "What is it served in?", help: "The container shape and material you can verify." },
  { key: "location", label: "Location", ask: "Is there a particular location?", help: "Optional. A city or branch name." },
] as const;

type Key = (typeof QUESTIONS)[number]["key"];

function Bubble({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-start gap-3">
      <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent-ink">
        <Icon name="sparkles" size={16} />
      </span>
      <div>
        <p className="mb-1 text-[11px] font-semibold text-text-secondary">Studio Assistant</p>
        <div className="rounded-2xl border border-border-default bg-white px-4 py-3 shadow-card">{children}</div>
      </div>
    </div>
  );
}

export function AddRestaurantChat({ onClose, onSaved }: { onClose: () => void; onSaved: (key: string, name: string) => void }) {
  const [answers, setAnswers] = useState<Partial<Record<Key, string>>>({});
  const [text, setText] = useState("");
  const [profile, setProfile] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const step = QUESTIONS.findIndex((q) => answers[q.key] === undefined);
  const question = step < 0 ? null : QUESTIONS[step];
  const name = answers.name ?? "";
  const details = QUESTIONS.slice(1).filter((q) => answers[q.key]).length;

  const send = () => {
    if (!question || !text.trim()) return;
    setAnswers((a) => ({ ...a, [question.key]: text.trim() }));
    setText("");
    setError(null);
  };

  const save = () => {
    try {
      const saved = saveRestaurant(name, {
        dish: answers.dish,
        foodType: answers.foodType,
        packaging: answers.packaging,
      });
      onSaved(`local:${saved.id}`, saved.name);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return (
    <StudioModal title="Add a restaurant" icon="restaurant" size="lg" className="sm:h-[calc(100dvh-6rem)] sm:max-w-[69rem]" onClose={onClose} initialFocus="#add-restaurant-reply">
      <div className="flex items-center justify-between border-b border-border-divider px-6 py-3 text-xs">
        <p className="inline-flex items-center gap-2 font-semibold text-brand-navy">
          <span aria-hidden className="size-2 rounded-full bg-[var(--admin-indicator)]" /> Guided conversation
        </p>
        <p className="text-text-secondary">{question?.label ?? "All done"}</p>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
        <div className="mx-auto flex max-w-2xl flex-col gap-4">
          <p className="flex items-center gap-2 rounded-xl border border-border-divider px-4 py-3 text-xs text-text-secondary">
            <Icon name="sparkles" size={14} className="text-accent-ink" />
            <b className="text-brand-navy">Local assistant.</b> No live brand research or photo analysis.
          </p>
          {QUESTIONS.slice(0, step < 0 ? QUESTIONS.length : step + 1).map((q) => (
            <div key={q.key} className="flex flex-col gap-3">
              <Bubble>
                <p className="text-sm font-semibold text-brand-navy">{q.ask}</p>
                <p className="mt-1 text-xs text-text-secondary">{q.help}</p>
              </Bubble>
              {answers[q.key] !== undefined && (
                <p className="max-w-[80%] self-end rounded-2xl bg-primary px-4 py-2 text-sm text-white">{answers[q.key] || "Skipped"}</p>
              )}
            </div>
          ))}
        </div>
      </div>
      {question && (
        <form
          className="border-t border-border-default px-6 py-3"
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
        >
          <div className="mx-auto flex max-w-2xl items-end gap-3 rounded-2xl border border-border-default px-4 py-3 shadow-card">
            <label className="min-w-0 flex-1 text-xs font-semibold text-text-secondary">
              {question.label}
              <input
                id="add-restaurant-reply"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={`Enter ${question.label.toLowerCase()}...`}
                className="mt-1 block w-full bg-transparent py-1 text-sm font-normal text-text-primary outline-none"
              />
            </label>
            {step > 0 && (
              <button type="button" onClick={() => setAnswers((a) => ({ ...a, [question.key]: "" }))} className="min-h-11 px-2 text-xs font-semibold text-text-secondary">
                Skip
              </button>
            )}
            <button type="submit" disabled={!text.trim()} className="min-h-11 rounded-full bg-primary px-4 text-xs font-semibold text-white disabled:opacity-50">
              Send
            </button>
          </div>
        </form>
      )}
      <div className="flex items-center justify-between gap-3 border-t border-border-default px-6 py-3">
        <div className="text-xs">
          <p className="font-semibold text-brand-navy">Restaurant profile</p>
          <p className="text-text-secondary">
            <b className="font-semibold text-brand-navy">{name || "Name not entered"}</b> · {details} of 4 details
          </p>
          {profile && (
            <dl className="mt-2 grid grid-cols-[6rem_1fr] gap-y-1">
              {QUESTIONS.slice(1).map((q) => (
                <div key={q.key} className="contents">
                  <dt className="text-text-secondary">{q.label}</dt>
                  <dd className="text-text-primary">{answers[q.key] || "—"}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
        <button type="button" aria-expanded={profile} onClick={() => setProfile((v) => !v)} className="min-h-10 rounded-full border border-text-secondary px-4 text-xs font-semibold text-brand-navy">
          {profile ? "Hide profile" : "Show profile"}
        </button>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-default px-6 py-3">
        <p role={error ? "alert" : undefined} className={cn("text-xs", error ? "text-error-ink" : "text-text-secondary")}>
          {error ?? (name ? "Saved in this browser only." : "Enter the restaurant name to continue.")}
        </p>
        <div className="flex items-center gap-4">
          <button type="button" onClick={onClose} className="min-h-10 text-xs font-semibold text-brand-navy">
            Cancel
          </button>
          <button type="button" disabled={!name} onClick={save} className="min-h-11 rounded-full bg-primary px-4 text-xs font-semibold text-white disabled:opacity-50">
            Save restaurant
          </button>
        </div>
      </div>
    </StudioModal>
  );
}
