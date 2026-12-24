"use client";

import { useMemo } from "react";
import {
  AllergenPanel,
  AllergenWarning,
  AsideSection,
  CenteredShell,
  DetailPage,
  DetailPageSkeleton,
  DetailSection,
  FooterAction,
  IngredientsPanel,
  LimitedCheckNote,
  MacroDonut,
  MedicalNote,
  MethodPanel,
  PrimaryButton,
  RecipeRatingsSection,
  RelatedHeading,
  RelatedRow,
  SaveHeartButton,
  SecondaryButton,
  StatePanel,
  SurgeryNote,
  relatedItems,
  usePortionSheet,
  useRecoveringFromSurgery,
} from "@/components";
import { getErrorMessage } from "@/lib/api";
import { useNavigate, useParams } from "@/lib/nav";
import { fitFor } from "@/lib/nutrition";
import {
  toast,
  useDayBudget,
  useProfile,
  useRecipe,
  useAllRecipes,
  useRequireAccount,
  useSaved,
  useShoppingList,
} from "@/lib/store";
import { isLimitedCheck, toRecipeVM } from "./adapt";

export function RecipeDetailScreen() {
  const { id = "" } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const requireAccount = useRequireAccount();
  const shopping = useShoppingList();
  const one = useRecipe(id);
  const list = useAllRecipes();
  const saved = useSaved();
  const { profile } = useProfile();
  const { budget } = useDayBudget();
  const surgery = useRecoveringFromSurgery();
  const portion = usePortionSheet({ context: "cook" });
  const all = useMemo(() => (list.data?.items ?? []).map(toRecipeVM), [list.data]);

  if (one.isLoading && !one.data) return <DetailPageSkeleton />;
  if (!one.data)
    return (
      <CenteredShell>
        <StatePanel
          icon="search"
          title="That recipe isn't here"
          body={
            one.error
              ? getErrorMessage(one.error)
              : "It may have been removed from the catalogue, or the link may be out of date."
          }
          primary={{ label: "Browse recipes", to: "/recipes" }}
          secondary={{ label: "Go to Home", to: "/home" }}
        />
      </CenteredShell>
    );

  const r = toRecipeVM(one.data);
  const idx = all.findIndex((x) => x.id === r.id);
  const neighbour = (d: number) => {
    const t = idx < 0 ? undefined : all[idx + d];
    return t ? { to: `/recipes/${t.id}`, title: t.title } : undefined;
  };
  const related = relatedItems(r, all, (x) => x.tags);
  // Opening by id carries no dietary check; the filtered list does.
  const limited = isLimitedCheck(r) || (idx >= 0 && isLimitedCheck(all[idx]));
  const isSaved = saved.isSaved("recipe", r.id);
  const end = r.description.search(/[.!?](\s|$)/);
  const lede = end === -1 ? r.description : r.description.slice(0, end + 1);
  const minutes = /^(\d+)\s*min/.exec(r.time)?.[1];
  const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? "" : "s"}`;

  return (
    <>
      <DetailPage
        image={r.image}
        badge={r.badge || undefined}
        title={r.title}
        subtitle="Cook at home"
        lede={lede || undefined}
        stats={[
          { value: String(r.calories), unit: "kcal", label: "Per serving" },
          { value: String(r.protein), unit: "g", label: "Protein" },
          minutes
            ? { value: minutes, unit: "min", label: "Total time" }
            : { value: String(r.carbs), unit: "g", label: "Carbs" },
        ]}
        meta={[
          ...(r.steps.length > 0
            ? [{ icon: "chefHat" as const, label: count(r.steps.length, "step") }]
            : []),
          ...(r.ingredients.length > 0
            ? [{ icon: "leaf" as const, label: count(r.ingredients.length, "ingredient") }]
            : []),
        ]}
        backLabel="Recipes"
        fallbackRoute="/recipes"
        fit={fitFor(r, budget)}
        prev={neighbour(-1)}
        next={neighbour(1)}
        aside={
          <AsideSection title="Where the calories come from">
            <MacroDonut
              macros={{ protein: r.protein, carbs: r.carbs, fat: r.fat }}
              total={r.calories}
              variant="detail"
            />
          </AsideSection>
        }
        footer={
          <>
            <FooterAction caption={isSaved ? "Saved" : "Save"} className="flex-none">
              <SaveHeartButton
                pressed={isSaved}
                onToggle={() =>
                  void saved.toggle({
                    itemType: "recipe",
                    itemId: r.id,
                    title: r.title,
                    subtitle: r.time,
                  })
                }
                label="Save recipe"
                title={isSaved ? "Saved" : "Save"}
                size={22}
                className="size-14 shrink-0 rounded-2xl border border-border-default shadow-none"
              />
            </FooterAction>
            <FooterAction caption="Add it to today's log">
              <SecondaryButton
                label="Log this meal"
                className="text-onb-body"
                onPress={() =>
                  portion.open({
                    id: r.id,
                    title: r.title,
                    subtitle: r.time,
                    calories: r.calories,
                    protein: r.protein,
                    carbs: r.carbs,
                    fat: r.fat,
                    sourceType: "recipe",
                  })
                }
              />
            </FooterAction>
            <FooterAction caption="Step-by-step cooking">
              <PrimaryButton
                label="CookThis!"
                onPress={() => navigate(`/recipes/${r.id}/ingredients`)}
              />
            </FooterAction>
          </>
        }
      >
        <AllergenWarning recipe={r} userAllergies={profile?.allergies ?? []} />
        {limited && <LimitedCheckNote />}
        <AllergenPanel allergens={r.allergens} userAllergies={profile?.allergies ?? []} />
        <MethodPanel steps={r.steps} />
        <IngredientsPanel
          items={r.ingredients}
          action={
            <SecondaryButton
              label="Add to shopping list"
              className="h-11 text-onb-body"
              onPress={() => {
                if (!requireAccount("The shopping list")) return;
                const added = shopping.add(r.ingredients, r.title, { recipeId: r.id, whole: true });
                toast.success(added === 1 ? "1 ingredient added" : `${added} ingredients added`, {
                  body: `From ${r.title}.`,
                  action: { label: "Open list", run: () => navigate("/shopping-list") },
                });
              }}
            />
          }
        />
        {surgery && (
          <SurgeryNote>
            Follow your care team&apos;s guidance on how much to eat, and log the portion you
            actually have.
          </SurgeryNote>
        )}
        {r.description.length > lede.length && (
          <DetailSection title="About this dish">
            <p className="text-onb-body text-text-secondary">{r.description}</p>
          </DetailSection>
        )}
        <RecipeRatingsSection recipeId={r.id} />
        <MedicalNote />
        {related.length > 0 && (
          <section className="flex flex-col gap-3 border-t border-border-divider pt-5">
            <RelatedHeading>More to cook</RelatedHeading>
            <div className="flex flex-col gap-2.5">
              {related.map((x) => (
                <RelatedRow
                  key={x.id}
                  image={x.image}
                  title={x.title}
                  subtitle={`${x.time} · ${x.calories} kcal`}
                  tag={x.badge}
                  to={`/recipes/${x.id}`}
                />
              ))}
            </div>
          </section>
        )}
      </DetailPage>
      {portion.sheet}
    </>
  );
}
