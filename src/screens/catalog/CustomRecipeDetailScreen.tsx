"use client";

import { useState } from "react";
import {
  CenteredShell,
  DetailFrame,
  DetailSection,
  Disclosure,
  IngredientsPanel,
  MacroDonut,
  MedicalNote,
  MethodPanel,
  NutritionLine,
  PrimaryButton,
  SecondaryButton,
  StatePanel,
  SurgeryNote,
  usePortionSheet,
  useRecoveringFromSurgery,
} from "@/components";
import { getErrorMessage } from "@/lib/api";
import { Link, useNavigate, useParams } from "@/lib/nav";
import { toast, useRequireAccount, useShoppingList } from "@/lib/store";
import {
  UNIT_LABEL,
  ingredientMacros,
  recipeNutrition,
  stepsOf,
  submitCustomRecipeForReview,
  useCustomRecipe,
  type CustomRecipe,
  type RecipeIngredient,
} from "@/lib/store/customRecipes";

const line = (i: RecipeIngredient) => {
  const qty =
    i.quantity === null ? "" : `${Math.round(i.quantity * 100) / 100} ${UNIT_LABEL[i.unit]} `;
  const none = ingredientMacros(i).source === "none";
  return `${qty}${i.name}${none ? " · no nutrition" : ""}`;
};

/** Where the recipe is in review, with the way to submit (or resubmit) it. */
function ReviewPanel({ recipe }: { recipe: CustomRecipe }) {
  const requireAccount = useRequireAccount();
  const [busy, setBusy] = useState(false);
  const status = recipe.reviewStatus;

  const submit = async () => {
    if (!requireAccount("Submitting recipes")) return;
    setBusy(true);
    try {
      await submitCustomRecipeForReview(recipe.id);
      toast.success(`${recipe.title} submitted`, {
        body: "We'll let you know when it has been reviewed.",
      });
    } catch (e) {
      toast.error("Couldn't submit this recipe", { body: getErrorMessage(e) });
    } finally {
      setBusy(false);
    }
  };

  const copy =
    status === "IN_REVIEW"
      ? {
          title: "In review",
          body: "Your recipe is waiting for our team. We'll notify you when it's reviewed.",
        }
      : status === "PUBLISHED"
        ? {
            title: "Published",
            body: "Your recipe is in the ForkThis catalogue for everyone to find.",
          }
        : status === "REJECTED"
          ? {
              title: "Not approved",
              body: "Edit your recipe using the note below, then submit it again.",
            }
          : {
              title: "Share it with ForkThis",
              body: "Submit this recipe for review. If we approve it, it joins the catalogue.",
            };

  return (
    <section aria-label="Recipe review" className="panel flex flex-col gap-2 p-4">
      <p className="onb-eyebrow">{copy.title}</p>
      <p className="text-onb-body text-text-secondary">{copy.body}</p>
      {status === "REJECTED" && recipe.reviewNotes && (
        <p role="note" className="rounded-xl bg-brand-cream p-3 text-onb-body text-text-primary">
          {recipe.reviewNotes}
        </p>
      )}
      {status !== "IN_REVIEW" && status !== "PUBLISHED" && (
        <SecondaryButton
          label={
            busy ? "Submitting…" : status === "REJECTED" ? "Submit again" : "Submit for review"
          }
          className="mt-1 h-11 text-onb-body"
          disabled={busy}
          onPress={() => void submit()}
        />
      )}
    </section>
  );
}

/** `/recipes/mine/:id`: a recipe the person built themselves. */
export function CustomRecipeDetailScreen() {
  const { id = "" } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const recipe = useCustomRecipe(id);
  const requireAccount = useRequireAccount();
  const shopping = useShoppingList();
  const surgery = useRecoveringFromSurgery();
  const portion = usePortionSheet({ context: "log" });

  if (!recipe)
    return (
      <CenteredShell>
        <StatePanel
          icon="search"
          title="That Recipe Isn't Here"
          body="It may have been deleted. Meals you logged from it are still in your log."
          primary={{ label: "My recipes", to: "/recipes" }}
          secondary={{ label: "Go to Home", to: "/home" }}
        />
      </CenteredShell>
    );

  const n = recipeNutrition(recipe);
  const servingsText = `${recipe.servings} ${recipe.servings === 1 ? "serving" : "servings"}`;
  return (
    <>
      <DetailFrame
        image={recipe.photo ?? ""}
        badge="My recipe"
        title={recipe.title}
        subtitle={`${servingsText} · ${recipe.ingredients.length} ${recipe.ingredients.length === 1 ? "ingredient" : "ingredients"}`}
        fallbackRoute="/recipes"
        footer={
          <>
            <SecondaryButton
              label="Edit"
              className="text-onb-body"
              onPress={() => navigate(`/recipes/mine/${recipe.id}/edit`)}
            />
            <PrimaryButton
              label="Log this meal"
              onPress={() =>
                portion.open({
                  id: recipe.id,
                  title: recipe.title,
                  subtitle: servingsText,
                  calories: n.perServing.calories,
                  protein: n.perServing.protein,
                  carbs: n.perServing.carbs,
                  fat: n.perServing.fat,
                  sourceType: "custom",
                })
              }
            />
          </>
        }
      >
        <NutritionLine {...n.perServing} label="Nutrition per Serving" />
        <ReviewPanel recipe={recipe} />
        {n.incomplete > 0 && (
          <p role="status" className="panel p-3 text-onb-body text-text-primary">
            {n.incomplete} {n.incomplete === 1 ? "ingredient has" : "ingredients have"} no
            nutrition, so the figures above leave {n.incomplete === 1 ? "it" : "them"} out.{" "}
            <Link
              to={`/recipes/mine/${recipe.id}/edit`}
              className="type-button text-primary underline-offset-2 hover:underline"
            >
              Add it
            </Link>
          </p>
        )}
        <IngredientsPanel
          items={recipe.ingredients.map(line)}
          action={
            <SecondaryButton
              label="Add to shopping list"
              className="h-11 text-onb-body"
              onPress={() => {
                if (!requireAccount("The shopping list")) return;
                shopping.add(
                  recipe.ingredients.map((i) => line(i).replace(" · no nutrition", "")),
                  recipe.title,
                );
                toast.success(`${recipe.ingredients.length} ingredients added`, {
                  body: `From ${recipe.title}.`,
                  action: { label: "Open list", run: () => navigate("/shopping-list") },
                });
              }}
            />
          }
        />
        {stepsOf(recipe).length > 0 && <MethodPanel steps={stepsOf(recipe)} />}
        {surgery && (
          <SurgeryNote>
            Follow your care team&apos;s guidance on how much to eat, and log the portion you
            actually have.
          </SurgeryNote>
        )}
        <DetailSection title="Serving size">
          <p className="text-onb-body text-text-secondary">
            Makes {recipe.servings} {recipe.servings === 1 ? "serving" : "servings"}
            {n.totalGrams === null
              ? ". Add a finished weight when you edit it to log by grams."
              : `, about ${Math.round(n.totalGrams / recipe.servings)} g each. You can log by servings or by grams.`}
          </p>
        </DetailSection>
        <Disclosure title="Full Nutrition" summary="Macro split">
          <MacroDonut
            macros={{
              protein: n.perServing.protein,
              carbs: n.perServing.carbs,
              fat: n.perServing.fat,
            }}
            total={n.perServing.calories}
            variant="detail"
          />
        </Disclosure>
        <MedicalNote />
      </DetailFrame>
      {portion.sheet}
    </>
  );
}
