"use client";

/**
 * Component reference (forkthis-admin-developer-handoff / app-admin-five-blue "Design system"):
 * live samples of the shared admin primitives and their states, for anyone building a new screen.
 * All state here is local — nothing saves, generates an image or changes catalogue data.
 */

import { useRef, useState } from "react";
import { Dialog } from "@/components/Collections";
import { cn } from "@/lib/utils";
import {
  Button,
  Checkbox,
  EmptyState,
  Field,
  Input,
  LoadingState,
  Notice,
  Progress,
  Select,
  Switch,
  Textarea,
} from "./primitives";
import { CARD, Chip, PageHeader, SectionTitle, Segmented, StatusBadge } from "./ui";

const SWATCHES: [string, string][] = [
  ["Primary action", "--color-primary"],
  ["Selected", "--admin-selected"],
  ["Focus", "--color-focus"],
  ["Text", "--color-text-primary"],
  ["Secondary text", "--color-text-secondary"],
  ["Surface", "--color-brand-cream"],
  ["Page", "--color-brand-warm-gray"],
  ["Brand accent", "--color-accent"],
  ["Success", "--color-positive-ink"],
  ["Warning", "--color-accent-ink"],
  ["Error", "--color-error-ink"],
];

const BUTTON_STATES = ["default", "hover", "focus", "pressed", "disabled", "loading"] as const;
const STAGES = ["DRAFT", "IN_REVIEW", "APPROVED", "PUBLISHED", "UNPUBLISHED"] as const;

const NAV = ["Foundations", "Actions", "Fields", "Selection", "Feedback", "Dialogs"] as const;

export function DesignSystemScreen() {
  const [lastAction, setLastAction] = useState("Choose a sample control to inspect its behavior.");
  const timer = useRef<number | undefined>(undefined);
  const [working, setWorking] = useState(false);
  const [confirming, setConfirming] = useState(false);

  // Actions
  const [tab, setTab] = useState<"recipe" | "hack">("recipe");
  const [select, setSelect] = useState<"recipe" | "hack">("recipe");
  const [checked, setChecked] = useState(false);
  const [switched, setSwitched] = useState(false);
  const [chipOn, setChipOn] = useState(false);

  // Fields
  const [name, setName] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const invalid = submitted && !name.trim();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Design system"
        subtitle="Live components and their states, shared across the admin app."
      />
      <Notice title="Interactive reference">
        These samples use local React state. They do not generate images, change content or contact
        a service.
      </Notice>
      <nav aria-label="Component sections" className="flex flex-wrap gap-x-4 gap-y-1 text-[13px]">
        {NAV.map((n) => (
          <a key={n} href={`#system-${n.toLowerCase()}`} className="font-semibold text-brand-navy hover:underline">
            {n}
          </a>
        ))}
      </nav>

      <section id="system-foundations" aria-labelledby="system-foundations-title" className={cn(CARD, "scroll-mt-4")}>
        <h2 id="system-foundations-title" className="text-[15px] type-display text-brand-navy">
          Foundations
        </h2>
        <p className="text-xs text-text-secondary">Semantic colors, type, spacing and shape.</p>
        <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-5">
          {SWATCHES.map(([label, token]) => (
            <div key={token}>
              <span
                aria-hidden
                className="block h-10 w-full rounded-lg border border-border-default"
                style={{ background: `var(${token})` }}
              />
              <strong className="mt-1.5 block text-[12px] text-text-primary">{label}</strong>
              <code className="text-[11px] text-text-secondary">{token}</code>
            </div>
          ))}
        </div>
        <div className="mt-5 grid gap-5 border-t border-border-divider pt-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1">
            <p className="text-xl type-display text-brand-navy">Page title</p>
            <p className="text-[15px] type-display text-brand-navy">Section title</p>
            <p className="text-sm text-text-primary">Body copy stays readable and wraps naturally.</p>
            <p className="text-[13px] font-semibold text-text-primary">Labels and controls</p>
            <p className="text-xs text-text-secondary">Supporting detail</p>
          </div>
          <div>
            <h3 className="text-[13px] font-semibold text-text-primary">Spacing and shape</h3>
            <p className="mt-1 text-xs text-text-secondary">4, 8, 12, 16, 20, 24, 32 and 40px spacing.</p>
            <p className="text-xs text-text-secondary">4, 8, 12 and 16px radii, plus full-radius chips.</p>
            <p className="text-xs text-text-secondary">160–240ms state transitions.</p>
          </div>
        </div>
      </section>

      <section id="system-actions" aria-labelledby="system-actions-title" className={cn(CARD, "scroll-mt-4")}>
        <h2 id="system-actions-title" className="text-[15px] type-display text-brand-navy">
          Actions
        </h2>
        <p className="text-xs text-text-secondary">
          Tab to inspect real focus. Every enabled sample reports its action below.
        </p>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {BUTTON_STATES.map((s) => (
            <div key={s}>
              <span className="mb-1 block text-[11px] text-text-secondary">{s}</span>
              <Button
                disabled={s === "disabled"}
                loading={s === "loading"}
                loadingLabel="Saving…"
                onClick={() => setLastAction(`Activated the ${s} sample.`)}
              >
                Save changes
              </Button>
            </div>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {(["primary", "secondary", "ghost", "danger"] as const).map((v) => (
            <Button key={v} variant={v} onClick={() => setLastAction(`Activated the ${v} action.`)}>
              {v}
            </Button>
          ))}
          <Button
            loading={working}
            loadingLabel="Working…"
            onClick={() => {
              if (working) return;
              setWorking(true);
              timer.current = window.setTimeout(() => {
                setWorking(false);
                setLastAction("The sample operation completed. No catalogue data changed.");
              }, 800);
            }}
          >
            Run sample operation
          </Button>
        </div>
        <div className="mt-4">
          <Notice tone="info" title="Last sample action">
            {lastAction}
          </Notice>
        </div>
      </section>

      <section id="system-fields" aria-labelledby="system-fields-title" className={cn(CARD, "scroll-mt-4")}>
        <h2 id="system-fields-title" className="text-[15px] type-display text-brand-navy">
          Fields and validation
        </h2>
        <p className="text-xs text-text-secondary">
          Errors identify the field and describe the correction.
        </p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field label="Default input" hint="A visible label and a connected hint.">
            <Input placeholder="Recipe title" />
          </Field>
          <Field label="Read-only input" hint="This value is provided by the model configuration.">
            <Input readOnly value="Locked house style" />
          </Field>
          <Field label="Disabled input">
            <Input disabled defaultValue="Not available for this item" />
          </Field>
          <Field label="Select">
            <Select defaultValue="recipe">
              <option value="recipe">Homemade recipe</option>
              <option value="hack">Fast hack</option>
              <option value="unavailable" disabled>
                Unavailable option
              </option>
            </Select>
          </Field>
          <div className="sm:col-span-2">
            <Field label="Notes" hint="Long text wraps without moving other controls.">
              <Textarea rows={3} placeholder="Add a precise correction" />
            </Field>
          </div>
        </div>
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            setSubmitted(true);
          }}
          className="mt-4 flex flex-col gap-3 border-t border-border-divider pt-4"
        >
          <Field
            label="Sample dish name"
            required
            hint="Submit an empty name to inspect the error state."
            error={invalid ? "Enter a dish name before continuing." : undefined}
          >
            <Input
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setSubmitted(false);
              }}
            />
          </Field>
          {submitted && !invalid && (
            <Notice tone="success">The sample form is valid. No content was saved.</Notice>
          )}
          <div className="flex gap-2">
            <Button type="submit">Validate sample</Button>
            <Button
              variant="secondary"
              type="button"
              onClick={() => {
                setName("");
                setSubmitted(false);
              }}
            >
              Reset sample
            </Button>
          </div>
        </form>
      </section>

      <section id="system-selection" aria-labelledby="system-selection-title" className={cn(CARD, "scroll-mt-4")}>
        <h2 id="system-selection-title" className="text-[15px] type-display text-brand-navy">
          Selection and status
        </h2>
        <p className="text-xs text-text-secondary">Disabled choices are skipped by keyboard navigation.</p>
        <div className="mt-4 flex flex-col gap-4">
          <Segmented
            label="Content sample"
            value={tab}
            onChange={setTab}
            options={[
              { value: "recipe", label: "Recipes" },
              { value: "hack", label: "Fast hacks" },
            ]}
          />
          <p className="text-xs text-text-secondary">
            {tab === "recipe" ? "Homemade recipe sample panel." : "Fast hack sample panel."}
          </p>
          <Field label="Meal type sample">
            <Select value={select} onChange={(e) => setSelect(e.target.value as "recipe" | "hack")}>
              <option value="recipe">Recipe</option>
              <option value="hack">Fast hack</option>
            </Select>
          </Field>
          <div className="flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-2 text-[13px] text-text-primary">
              <Checkbox checked={checked} onChange={(e) => setChecked(e.target.checked)} /> Include this sample
            </label>
            <label className="flex items-center gap-2 text-[13px] text-text-secondary">
              <Checkbox disabled /> Unavailable choice
            </label>
            <Switch label="Sample notifications" checked={switched} onChange={setSwitched} />
            <Switch label="Locked sample setting" checked disabled onChange={() => {}} />
          </div>
          <div className="flex flex-wrap gap-2">
            <Chip on={chipOn} onClick={() => setChipOn((v) => !v)}>
              Selectable filter
            </Chip>
            <Chip on={false} onClick={() => setLastAction("Unavailable filter activated.")}>
              Static metadata
            </Chip>
          </div>
          <div className="flex flex-wrap gap-2">
            {STAGES.map((s) => (
              <StatusBadge key={s} status={s} />
            ))}
          </div>
        </div>
      </section>

      <section id="system-feedback" aria-labelledby="system-feedback-title" className={cn(CARD, "scroll-mt-4")}>
        <h2 id="system-feedback-title" className="text-[15px] type-display text-brand-navy">
          Feedback and data states
        </h2>
        <p className="text-xs text-text-secondary">
          Use only states that exist in the workflow — don&rsquo;t invent network loading for a synchronous filter.
        </p>
        <div className="mt-4 flex flex-col gap-2.5">
          <Notice tone="info" title="Review before publishing">
            An image approval and a content publication are separate actions.
          </Notice>
          <Notice tone="success" title="Changes saved">
            The operation completed and the result is available.
          </Notice>
          <Notice tone="warning" title="Review is required">
            Confirm the visual checks before approving.
          </Notice>
          <Notice tone="error" title="Image could not be generated">
            Your dish details are preserved. Try the operation again.
          </Notice>
        </div>
        <div className="mt-4">
          <Progress label="Example determinate task" value={62} />
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <div className={CARD}>
            <LoadingState label="Example loading state" />
          </div>
          <EmptyState
            title="No items yet"
            icon="adminContent"
            description="Create a first item to populate this list."
            actions={
              <Button onClick={() => setLastAction("The empty-state sample action was activated.")}>
                Create sample item
              </Button>
            }
          />
          <EmptyState
            kind="filtered"
            title="No matching items"
            description="Clear the search to see the catalogue again."
            actions={
              <Button variant="secondary" onClick={() => setLastAction("The sample filters were cleared.")}>
                Clear sample filters
              </Button>
            }
          />
        </div>
      </section>

      <section id="system-dialogs" aria-labelledby="system-dialogs-title" className={cn(CARD, "scroll-mt-4")}>
        <h2 id="system-dialogs-title" className="text-[15px] type-display text-brand-navy">
          Dialogs and confirmations
        </h2>
        <p className="text-xs text-text-secondary">
          Focus enters the dialog, stays inside it, and returns to the trigger after closing. Escape cancels.
        </p>
        <div className="mt-4">
          <Button variant="secondary" onClick={() => setConfirming(true)}>
            Open sample confirmation
          </Button>
        </div>
        {confirming && (
          <Dialog title="Discard sample changes?" onClose={() => setConfirming(false)} className="max-w-md">
            <p className="text-sm text-text-secondary">
              This only resets the example. Your recipes and images are unaffected.
            </p>
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <Button variant="secondary" onClick={() => setConfirming(false)}>
                Keep sample
              </Button>
              <Button
                variant="danger"
                onClick={() => {
                  setName("");
                  setSubmitted(false);
                  setConfirming(false);
                  setLastAction("Sample changes discarded.");
                }}
              >
                Discard sample
              </Button>
            </div>
          </Dialog>
        )}
      </section>

      <section className={cn(CARD, "bg-navy-soft")}>
        <SectionTitle>Component contract</SectionTitle>
        <p className="text-xs text-text-secondary">
          Every admin screen uses the shared primitives in{" "}
          <code className="rounded bg-white px-1 py-0.5 text-[11px]">./primitives</code> and{" "}
          <code className="rounded bg-white px-1 py-0.5 text-[11px]">./ui</code> instead of ad-hoc
          buttons, inputs or badges.
        </p>
      </section>
    </div>
  );
}
