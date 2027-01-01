"use client";

import { useMemo } from "react";
import {
  AllergenPanel,
  AllergenWarning,
  AskAssistantCard,
  CenteredShell,
  DetailJumpSection,
  DetailPage,
  DetailPageSkeleton,
  DishCard,
  FooterAction,
  GUIDANCE_TIP,
  Icon,
  InfoTips,
  IngredientsPanel,
  LimitedCheckNote,
  MacroBento,
  MedicalNote,
  MethodPanel,
  PrimaryButton,
  RecipeRatingsSection,
  RelatedHeading,
  SaveHeartButton,
  SecondaryButton,
  StatePanel,
  StepCard,
  SurgeryNote,
  TagsSection,
  relatedItems,
  usePortionSheet,
  useRecoveringFromSurgery,
} from "@/components";
import { getErrorMessage } from "@/lib/api";
import { useIsDesktop } from "@/lib/hooks";
import { parseIngredients, saveCustomRecipe } from "@/lib/store/customRecipes";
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
  const isDesktop = useIsDesktop();
  const all = useMemo(() => (list.data?.items ?? []).map(toRecipeVM), [list.data]);

  if (one.isLoading && !one.data) return <DetailPageSkeleton />;
  if (!one.data)
    return (
      <CenteredShell>
        <StatePanel
          icon="search"
          title="That Recipe Isn't Here"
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
  const carbs = r.carbsKnown ? r.carbs : null;
  const fat = r.fatKnown ? r.fat : null;
  const idx = all.findIndex((x) => x.id === r.id);
  const neighbour = (d: number) => {
    const t = idx < 0 ? undefined : all[idx + d];
    return t ? { to: `/recipes/${t.id}`, title: t.title } : undefined;
  };
  const related = relatedItems(r, all, (x) => x.tags);
  // Opening by id carries no dietary check; the filtered list does.
  const limited = isLimitedCheck(r) || (idx >= 0 && isLimitedCheck(all[idx]));
  const isSaved = saved.isSaved("recipe", r.id);
  const minutes = /^(\d+)\s*min/.exec(r.time)?.[1];
  const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? "" : "s"}`;
  const toggleSaved = () =>
    void saved.toggle({ itemType: "recipe", itemId: r.id, title: r.title, subtitle: r.time });
  const addToList = () => {
    if (!requireAccount("The shopping list")) return;
    const added = shopping.add(r.ingredients, r.title, { recipeId: r.id, whole: true });
    toast.success(added === 1 ? "1 ingredient added" : `${added} ingredients added`, {
      body: `From ${r.title}.`,
      action: { label: "Open list", run: () => navigate("/shopping-list") },
    });
  };
  const copyList = async () => {
    try {
      await navigator.clipboard.writeText(r.ingredients.join("\n"));
      toast.success("Ingredient list copied");
    } catch {
      // No clipboard (an insecure context): the list is still on screen.
    }
  };
  // A private copy to change; the catalogue recipe stays as it is.
  const makeMine = () => {
    if (!requireAccount("Saving recipes")) return;
    const copy = saveCustomRecipe({
      id: "",
      title: r.title,
      servings: Math.min(100, Math.max(1, r.servings)),
      finishedGrams: null,
      photo: null,
      ingredients: parseIngredients(r.ingredients.join("\n")),
      steps: r.steps,
      updatedAt: 0, // set when saved
    });
    toast.success("Your version is ready to edit", {
      body: "Only you can see it. The original stays as it is.",
    });
    navigate(`/recipes/mine/${copy.id}/edit`);
  };
  const share = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title: r.title, url });
      else {
        await navigator.clipboard.writeText(url);
        toast.success("Link copied");
      }
    } catch {
      // Sharing was cancelled, or there is no clipboard.
    }
  };
  const ingredients = (
    <IngredientsPanel
      items={r.ingredients}
      action={
        <div className="flex flex-col gap-2">
          <SecondaryButton
            label="Add to shopping list"
            className="h-11 text-onb-body"
            onPress={addToList}
          />
          <SecondaryButton
            label="Copy list"
            className="h-11 text-onb-body"
            onPress={() => void copyList()}
          />
          <SecondaryButton
            label="Make my version"
            className="h-11 text-onb-body"
            onPress={makeMine}
          />
        </div>
      }
    />
  );
  const surgeryNote = surgery && (
    <SurgeryNote>
      Follow your care team&apos;s guidance on how much to eat, and log the portion you actually
      have.
    </SurgeryNote>
  );
  return (
    <>
      <DetailPage
        image={r.image}
        title={r.title}
        subtitle="Cook at home"
        lede={r.description || undefined}
        phoneSections={
          isDesktop
            ? undefined
            : [
                { id: "nutrition", label: "Nutrition" },
                { id: "ingredients", label: "Ingredients" },
                ...(r.steps.length > 0 ? [{ id: "method", label: "How to make it" }] : []),
              ]
        }
        phoneSection="CookThis!"
        phoneFacts={[
          "Cook at home",
          minutes ? `${minutes} min` : "",
          r.servings > 0 ? count(r.servings, "serving") : "",
        ]
          .filter(Boolean)
          .join(" · ")}
        phoneActions={
          <>
            <button
              type="button"
              aria-label="Share recipe"
              onClick={() => void share()}
              className="tap-44 relative flex size-10 shrink-0 items-center justify-center rounded-full border border-border-default bg-white text-brand-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
            >
              <Icon name="share" size={20} color="currentColor" />
            </button>
            <SaveHeartButton
              pressed={isSaved}
              onToggle={toggleSaved}
              label="Save recipe"
              size={20}
              className="size-10 shrink-0 border border-border-default shadow-none"
            />
          </>
        }
        meta={[
          ...(minutes ? [{ icon: "clock" as const, label: `${minutes} min` }] : []),
          ...(r.servings > 0
            ? [{ icon: "forkSpoon" as const, label: count(r.servings, "serving") }]
            : []),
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
        prev={isDesktop ? neighbour(-1) : undefined}
        next={isDesktop ? neighbour(1) : undefined}
        aside={
          isDesktop ? (
            <>
              <MacroBento unit="serving" calories={r.calories} protein={r.protein} carbs={carbs} fat={fat} carbsEstimated={r.carbsEstimated} fatEstimated={r.fatEstimated} />
              <AllergenPanel allergens={r.allergens} userAllergies={profile?.allergies ?? []} conflicts={r.dietaryConflicts} />
              {ingredients}
            </>
          ) : (
            <>
              <AllergenWarning recipe={r} userAllergies={profile?.allergies ?? []} />
              {limited && <LimitedCheckNote />}
              <DetailJumpSection id="nutrition">
                <MacroBento
                  unit="serving"
                  calories={r.calories}
                  protein={r.protein}
                  carbs={carbs}
                  fat={fat}
                  carbsEstimated={r.carbsEstimated}
                  fatEstimated={r.fatEstimated}
                />
              </DetailJumpSection>
              <AllergenPanel allergens={r.allergens} userAllergies={profile?.allergies ?? []} conflicts={r.dietaryConflicts} />
              <DetailJumpSection id="ingredients">{ingredients}</DetailJumpSection>
            </>
          )
        }
        footer={
          <>
            {isDesktop && (
              <FooterAction caption={isSaved ? "Saved" : "Save"} className="flex-none">
                <SaveHeartButton
                  pressed={isSaved}
                  onToggle={toggleSaved}
                  label="Save recipe"
                  title={isSaved ? "Saved" : "Save"}
                  size={22}
                  className="size-14 shrink-0 rounded-2xl border border-border-default shadow-none"
                />
              </FooterAction>
            )}
            {isDesktop && (
              <FooterAction caption="Share" className="flex-none basis-14">
                <button
                  type="button"
                  aria-label="Share recipe"
                  onClick={() => void share()}
                  className="flex size-14 shrink-0 items-center justify-center rounded-2xl border border-border-default bg-white text-brand-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                >
                  <Icon name="share" size={22} color="currentColor" />
                </button>
              </FooterAction>
            )}
            <FooterAction caption="Today's log" className="md:min-w-32">
              <SecondaryButton
                label="Log meal"
                className="text-onb-body"
                onPress={() =>
                  portion.open({
                    id: r.id,
                    title: r.title,
                    subtitle: r.time,
                    calories: r.calories,
                    protein: r.protein,
                    carbs,
                    fat,
                    carbsEstimated: r.carbsEstimated,
                    fatEstimated: r.fatEstimated,
                    sourceType: "recipe",
                  })
                }
              />
            </FooterAction>
            <FooterAction caption="Cooking guide" className="md:min-w-32">
              <PrimaryButton
                label="CookThis!"
                onPress={() => navigate(`/recipes/${r.id}/ingredients`)}
              />
            </FooterAction>
          </>
        }
      >
        {isDesktop ? (
          <>
            <AllergenWarning recipe={r} userAllergies={profile?.allergies ?? []} />
            {limited && <LimitedCheckNote />}
            {r.steps.length > 0 && <MethodPanel steps={r.steps} />}
            {surgeryNote}
          </>
        ) : (
          <DetailJumpSection id="method">
            {r.steps.length > 0 && <StepCard steps={r.steps} />}
            {surgeryNote}
            <InfoTips tips={[GUIDANCE_TIP]} />
          </DetailJumpSection>
        )}
        <TagsSection tags={r.goalTags} />
        <AskAssistantCard subject={r.title} />
        <RecipeRatingsSection recipeId={r.id} />
        {isDesktop && <MedicalNote />}
        {related.length > 0 && (
          <section className="flex flex-col gap-3 border-t border-border-divider pt-5">
            <RelatedHeading>More recipes</RelatedHeading>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
              {related.map((x) => (
                <DishCard
                  key={x.id}
                  item={{
                    id: x.id,
                    image: x.image,
                    title: x.title,
                    description: x.description || undefined,
                    calories: x.calories,
                    protein: x.protein,
                    fit: fitFor(x, budget),
                    to: `/recipes/${x.id}`,
                  }}
                  personalised={budget.personalised}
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
