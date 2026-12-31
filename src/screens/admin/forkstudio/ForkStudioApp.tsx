"use client";

import { useMemo } from "react";
import { Icon, type IconName } from "@/components/Icon";
import { adminApi, type AdminContentKind } from "@/lib/api";
import { ROUTES } from "@/lib/constants/routes";
import { useApiResource } from "@/lib/hooks";
import { Link, useNavigate, useSearchParams } from "@/lib/nav";
import { cn } from "@/lib/utils";
import { BulkRunnerView } from "../bulk/BulkRunnerView";
import { CatalogueScreen } from "../CatalogueScreen";
import { ContentChecks } from "../ContentChecks";
import { Button } from "../primitives";
import { ImageStudioDrawer } from "../studio/ImageStudioDrawer";
import { LibraryView } from "../studio/LibraryView";
import { PageHeader } from "../ui";
import { updatedAt } from "../catalogue";
import { CreateEntry } from "./CreateEntry";
import { WorkspaceOverview } from "./WorkspaceOverview";
import { starterQuery, templateQuery } from "./catalogTemplates";
import { useCards, type StudioCard } from "./useCards";

const VIEWS = ["image-studio", "library", "bulk"] as const;
type View = (typeof VIEWS)[number];

/** `/admin/catalogue`: ForkStudio for recipes and Fast Hacks; restaurants and menu items keep their own list. */
export function ForkStudioApp() {
  const [params] = useSearchParams();
  const type = params.get("type");
  if (type === "restaurants" || type === "menu-items") return <CatalogueScreen />;
  return <ForkStudio />;
}

const TOOLBAR: { view: View; label: string; icon: IconName }[] = [
  { view: "image-studio", label: "Image Studio", icon: "camera" },
  { view: "bulk", label: "Bulk Upload", icon: "csvFile" },
  { view: "library", label: "Library", icon: "bookmark" },
];

const kindParam = (v: string | null): "all" | "recipes" | "fast-hacks" => (v === "recipes" || v === "fast-hacks" ? v : "all");

function ForkStudio() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const data = useCards();

  const view = (VIEWS as readonly string[]).includes(params.get("view") ?? "") ? (params.get("view") as View) : null;
  const creating = params.get("create") !== null;
  const checking = params.get("view") === "checks";
  const forParam = params.get("for");
  const [forKind, forId] = (forParam ?? "").split(":");

  /** Change the URL's `view`, `create` and `for`; everything else (filters) stays. */
  const update = (patch: Record<string, string | null>, replace = false) => {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v === null) next.delete(k);
      else next.set(k, v);
    }
    setParams(next, { replace });
  };
  const closeTool = () => {
    update({ view: null, for: null }, true);
    data.refetch();
  };

  // The card an Image Studio session was opened for, from ?for=recipes:<id>.
  const target = useApiResource(
    () => adminApi.get(forKind as AdminContentKind, forId),
    [forKind, forId],
    { enabled: view === "image-studio" && (forKind === "recipes" || forKind === "fast-hacks") && !!forId },
  );
  const seed = useMemo(() => {
    const item = target.data;
    if (!item || (forKind !== "recipes" && forKind !== "fast-hacks")) return undefined;
    return {
      title: String(item.title ?? ""),
      kind: forKind === "recipes" ? ("recipe" as const) : ("fast_hack" as const),
      chain: forKind === "fast-hacks" ? String(item.restaurantName ?? "") || undefined : undefined,
      imageUrl: String(item.imageUrl ?? "") || undefined,
      entityId: item.id,
    };
  }, [target.data, forKind]);
  const waitingForSeed = view === "image-studio" && !!forId && !seed && !target.error;

  const openPhoto = (card: StudioCard) =>
    update({ view: "image-studio", for: `${card.kind}:${card.item.id}`, create: null });

  const drafts = useMemo(
    () =>
      data.cards
        .filter((c) => ["DRAFT", "REJECTED", ""].includes(c.status))
        .sort((a, b) => (updatedAt(b.item)?.getTime() ?? 0) - (updatedAt(a.item)?.getTime() ?? 0)),
    [data.cards],
  );

  const waiting = data.cards.filter((c) => c.status === "IN_REVIEW").length;
  const pill = "inline-flex min-h-11 items-center gap-2 rounded-full border border-border-default bg-white px-4 text-sm font-semibold text-brand-navy hover:bg-navy-soft";

  return (
    <div className="flex min-h-[calc(100dvh-7rem)] min-w-0 flex-col gap-5">
      {checking ? null : creating ? (
        <div>
          <button
            type="button"
            onClick={() => update({ create: null })}
            className="inline-flex min-h-10 items-center gap-2 rounded-full border border-border-default bg-white px-3 text-sm font-semibold text-brand-navy hover:bg-navy-soft"
          >
            <Icon name="arrowBack" size={14} /> Content
          </button>
        </div>
      ) : (
        <>
        <nav aria-label="Content sections" className="inline-flex w-fit gap-1 rounded-2xl border border-border-default bg-[var(--admin-icon-well)] p-1 text-sm font-semibold">
          <span aria-current="page" className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2 text-brand-navy shadow-sm">
            <Icon name="adminContent" size={17} /> Content library
          </span>
          <Link to={ROUTES.adminReview} className="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-text-secondary hover:text-brand-navy">
            <Icon name="adminReview" size={17} /> Review{waiting ? <span className="ml-2 text-xs">{waiting}</span> : null}
          </Link>
        </nav>
        <div className="[&_h1]:font-bold">
        <PageHeader
          title="Content"
          actions={
            <>
              <Button icon="plusSign" className="min-h-11 px-4 text-sm" onClick={() => update({ create: "1" })}>
                Create Content
              </Button>
              {TOOLBAR.map((t) => (
                <button key={t.view} type="button" onClick={() => update({ view: t.view, for: null })} className={cn(pill, t.view === "image-studio" ? "border-text-secondary" : "text-text-secondary")}>
                  <Icon name={t.icon} size={16} /> {t.label}
                </button>
              ))}
            </>
          }
        >
        </PageHeader>
        </div>
        </>
      )}

      {checking ? (
        <ContentChecks />
      ) : creating ? (
        <CreateEntry
          catalog={data.templates}
          catalogStatus={data.status}
          drafts={drafts}
          onChoose={(kind) => navigate(ROUTES.adminCatalogueNew(kind))}
          onTemplate={(source) => navigate(`${ROUTES.adminCatalogueNew(source.kind)}?${templateQuery(source)}`)}
          onStarter={(starter) => navigate(`${ROUTES.adminCatalogueNew(starter.kind)}?${starterQuery(starter)}`)}
        />
      ) : (
        <WorkspaceOverview
          key={`${params.get("type") ?? ""}|${params.get("q") ?? ""}`}
          cards={data.cards}
          status={data.status}
          error={data.error}
          refetch={data.refetch}
          initialKind={kindParam(params.get("type"))}
          initialSearch={params.get("q") ?? ""}
          onPhoto={openPhoto}
        />
      )}

      {view === "image-studio" && target.error && (
        <p role="alert" className={cn("rounded-lg bg-error-red/10 px-3 py-2 text-sm text-error-ink")}>
          The card for this Image Studio session could not be loaded: {target.error}
        </p>
      )}
      <ImageStudioDrawer open={view === "image-studio" && !waitingForSeed} onClose={closeTool} seed={seed} />
      <LibraryView open={view === "library"} onClose={closeTool} />
      <BulkRunnerView open={view === "bulk"} onClose={closeTool} />
    </div>
  );
}
