"use client";

import { useMemo } from "react";
import {
  AllergenPanel,
  AllergenWarning,
  AskPills,
  AsideSection,
  CenteredShell,
  DetailJumpSection,
  DetailPage,
  DetailPageSkeleton,
  DetailSection,
  FooterAction,
  GUIDANCE_TIP,
  Icon,
  InfoTips,
  IngredientsPanel,
  LimitedCheckNote,
  MacroBento,
  MacroDonut,
  MedicalNote,
  MethodPanel,
  NutritionList,
  PhoneSectionTitle,
  PrimaryButton,
  RecipeRatingsSection,
  RelatedHeading,
  RelatedRow,
  SaveHeartButton,
  SecondaryButton,
  StatePanel,
  StepCard,
  SurgeryNote,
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
  const tile =
    "flex min-h-16 min-w-0 flex-1 flex-col items-center justify-center gap-1.5 rounded-[14px] border border-border-default bg-white px-1.5 py-2.5 text-[12px] leading-4 type-button text-brand-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus";
  const phoneIngredients = (
    <section data-testid="recipe-ingredients" className="flex flex-col">
      <PhoneSectionTitle
        title="Ingredients"
        caption={`Everything you need · ${count(r.ingredients.length, "item")}`}
      />
      <ul className="mt-2 divide-y divide-border-divider">
        {r.ingredients.map((line, i) => (
          <li
            key={`${i}-${line}`}
            className="detail-body min-h-11 py-[11px] text-[15px] text-brand-navy"
          >
            {line}
          </li>
        ))}
      </ul>
      <div className="mt-3 flex items-stretch gap-2">
        <button type="button" onClick={() => void copyList()} className={tile}>
          <Icon name="copy" size={18} color="currentColor" />
          Copy list
        </button>
        <button type="button" onClick={addToList} className={tile}>
          <Icon name="shoppingCart" size={18} color="currentColor" />
          Add to list
        </button>
        <button type="button" onClick={makeMine} className={tile}>
          <Icon name="pencilEdit" size={18} color="currentColor" />
          Make my version
        </button>
      </div>
      <p className="detail-meta mt-2 text-[12px] text-text-secondary">
        Make my version lets you edit a copy as a new recipe. This one stays as it is.
      </p>
    </section>
  );
  const surgeryNote = surgery && (
    <SurgeryNote>
      Follow your care team&apos;s guidance on how much to eat, and log the portion you actually
      have.
    </SurgeryNote>
  );
  const notes = (
    <>
      <AllergenWarning recipe={r} userAllergies={profile?.allergies ?? []} />
      {limited && <LimitedCheckNote />}
      <AllergenPanel allergens={r.allergens} userAllergies={profile?.allergies ?? []} conflicts={r.dietaryConflicts} />
    </>
  );

  return (
    <>
      <DetailPage
        image={r.image}
        badge={r.badge || undefined}
        title={r.title}
        subtitle="Cook at home"
        lede={lede || undefined}
        phoneSections={
          isDesktop
            ? undefined
            : [
                { id: "ingredients", label: "Ingredients" },
                ...(r.steps.length > 0 ? [{ id: "method", label: "How to make it" }] : []),
                { id: "nutrition", label: "Nutrition" },
              ]
        }
        phoneSection="CookThis!"
        phoneFacts={[r.category.replace(/^./, (c) => c.toUpperCase()), r.badge]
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
        prev={isDesktop ? neighbour(-1) : undefined}
        next={isDesktop ? neighbour(1) : undefined}
        aside={
          isDesktop ? (
            <AsideSection title="Where the Calories Come From">
              <MacroDonut
                macros={{ protein: r.protein, carbs: r.carbs, fat: r.fat }}
                total={r.calories}
                variant="detail"
              />
            </AsideSection>
          ) : (
            <>
              <AllergenWarning recipe={r} userAllergies={profile?.allergies ?? []} />
              {limited && <LimitedCheckNote />}
              <MacroBento
                unit="serving"
                calories={r.calories}
                protein={r.protein}
                carbs={r.carbs}
                fat={r.fat}
              />
              <AllergenPanel allergens={r.allergens} userAllergies={profile?.allergies ?? []} conflicts={r.dietaryConflicts} />
              <DetailJumpSection id="ingredients">{phoneIngredients}</DetailJumpSection>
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
        {isDesktop ? (
          <>
            {notes}
            {r.steps.length > 0 && <MethodPanel steps={r.steps} />}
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
                    label="Make my version"
                    className="h-11 text-onb-body"
                    onPress={makeMine}
                  />
                </div>
              }
            />
            {surgeryNote}
          </>
        ) : (
          <>
            <DetailJumpSection id="method">
              {r.steps.length > 0 && <StepCard steps={r.steps} />}
              {surgeryNote}
            </DetailJumpSection>
            <DetailJumpSection id="nutrition">
              <NutritionList
                calories={r.calories}
                protein={r.protein}
                carbs={r.carbs}
                fat={r.fat}
              />
              <InfoTips tips={[GUIDANCE_TIP]} />
              <AskPills subject={r.title} />
            </DetailJumpSection>
          </>
        )}
        {isDesktop && r.description.length > lede.length && (
          <DetailSection title="About This Dish">
            <p className="text-onb-body text-text-secondary">{r.description}</p>
          </DetailSection>
        )}
        <RecipeRatingsSection recipeId={r.id} />
        {isDesktop && <MedicalNote />}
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
