"use client";

import { cn } from "@/lib/utils";
import { Link } from "@/lib/nav";
import { Icon } from "@/components/Icon";
import { ProductCardImage } from "@/components/Cards/ProductCard";
import { DESKTOP_CARD_GRID } from "@/components/Layout/Layout";
import { recipeNutrition, type CustomRecipe } from "@/lib/store/customRecipes";

/** The most recipes previewed before "See all". */
const SHOWN = 4;

function RecipeTile({ recipe }: { recipe: CustomRecipe }) {
  const { perServing } = recipeNutrition(recipe);
  return (
    <li className="min-w-0">
      <Link
        to={`/recipes/mine/${recipe.id}`}
        className="panel block overflow-hidden focus-visible:outline-2 focus-visible:outline-focus"
      >
        <ProductCardImage
          src={recipe.photo}
          fit="cover"
          sizes="180px"
          className="h-[150px] w-full"
          fallback={
            <span className="absolute inset-0 flex items-center justify-center bg-navy-soft text-brand-navy">
              <Icon name="chefHat" size={24} color="currentColor" />
            </span>
          }
        />
        <span className="block p-3">
          <span className="block text-[0.875rem] type-item-title leading-[17px] text-text-primary">
            {recipe.title}
          </span>
          <span className="mt-1 block text-[0.75rem] type-meta leading-4 text-text-secondary">
            {Math.round(perServing.calories)}kcal · {Math.round(perServing.protein)}g protein
          </span>
          <span className="mt-1 block text-[0.75rem] type-meta leading-4 text-text-secondary">
            {recipe.servings} {recipe.servings === 1 ? "serving" : "servings"}
          </span>
        </span>
      </Link>
      <Link
        to={`/recipes/mine/${recipe.id}/edit`}
        aria-label={`Edit ${recipe.title}`}
        className="inline-flex min-h-11 items-center gap-2 rounded-full px-3 text-[0.875rem] type-button-secondary text-primary"
      >
        <Icon name="pencilEdit" size={16} color="currentColor" />
        Edit recipe
      </Link>
    </li>
  );
}

/** One clear creation affordance, without a second button within a card. */
function CreateRecipeCard({ first = true }: { first?: boolean }) {
  return (
    <Link
      to="/recipes/new"
      aria-label="Create new recipe"
      className="group flex min-h-[104px] w-full max-w-[520px] items-center gap-2.5 rounded-[20px] border border-border-default bg-white px-3 py-3.5 text-left shadow-sm transition-colors hover:border-primary/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus sm:min-h-[108px] sm:gap-4 sm:px-4"
    >
      <span
        aria-hidden
        className="flex size-11 shrink-0 items-center justify-center rounded-[14px] bg-accent-soft text-accent-ink sm:size-[52px] sm:rounded-[16px]"
      >
        <Icon name="chefHat" size={27} color="currentColor" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[0.9375rem] type-display leading-5 text-brand-navy sm:text-base">
          Create new recipe
        </span>
        <span className="mt-1 block text-xs type-meta leading-4 text-text-secondary">
          {first
            ? "Save your ingredients and nutrition for easy logging."
            : "Add another meal to your recipe collection."}
        </span>
      </span>
      <span
        aria-hidden
        className="flex size-9 shrink-0 items-center justify-center rounded-full border border-border-default bg-white text-primary transition-colors group-hover:border-primary group-hover:bg-navy-soft sm:size-10"
      >
        <Icon name="plusSign" size={20} color="currentColor" />
      </span>
    </Link>
  );
}

/**
 * "My recipes" on CookThis! (forkthis-web `MyRecipesSection`): the person's own recipes, newest
 * first. `flat` is the phone's version (no band, two across); otherwise a slate band. An empty
 * library gets one first-use invitation.
 */
export function MyRecipesSection({
  recipes,
  flat = false,
}: {
  recipes: CustomRecipe[];
  flat?: boolean;
}) {
  const shown = recipes.slice(0, SHOWN);
  const total = recipes.length;
  const body = (
    <>
      {total === 0 ? (
        <div className="mt-4">
          <CreateRecipeCard />
        </div>
      ) : (
        <ul
          aria-label="My recipes"
          className={cn(
            "mt-4",
            flat
              ? "grid grid-cols-2 gap-x-3 gap-y-4 lg:grid-cols-4"
              : cn("grid grid-cols-2 gap-3", DESKTOP_CARD_GRID),
          )}
        >
          {flat && (
            <li className="col-span-2 min-w-0 md:hidden">
              <CreateRecipeCard first={false} />
            </li>
          )}
          {shown.map((r) => (
            <RecipeTile key={r.id} recipe={r} />
          ))}
        </ul>
      )}
      {total > SHOWN && (
        <Link
          to="/recipes/mine"
          className="flex min-h-11 items-center text-[0.875rem] type-button-secondary text-primary"
        >
          See all {total} of my recipes
        </Link>
      )}
    </>
  );

  if (flat) {
    return (
      <section aria-labelledby="my-recipes-heading">
        <h2
          id="my-recipes-heading"
          className="text-[0.875rem] type-section-title leading-[17px] text-text-primary"
        >
          My recipes{total > 0 && ` (${total})`}
        </h2>
        <p className="mt-1 text-[0.75rem] type-meta leading-4 text-text-secondary">
          Your own recipes. Only you can see them.
        </p>
        {body}
      </section>
    );
  }
  return (
    <section
      aria-labelledby="my-recipes-heading"
      className="-mx-5 bg-navy-50 px-5 py-6 md:-mx-8 md:px-8 lg:-mx-10 lg:px-10 2xl:-mx-12 2xl:px-12"
    >
      <h2 id="my-recipes-heading" className="text-onb-body type-section-title text-brand-navy">
        My recipes
        {total > 0 && <span className="type-meta text-text-secondary"> ({total})</span>}
      </h2>
      <p className="text-onb-meta type-meta text-text-secondary">
        Your own recipes. Only you can see them.
      </p>
      {body}
    </section>
  );
}
