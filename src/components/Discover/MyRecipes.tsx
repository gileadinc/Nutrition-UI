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
  const empty = flat ? (
    <div className="mt-4 rounded-[24px] bg-primary-soft p-5">
      <p className="text-[0.75rem] type-meta leading-4 text-text-secondary">Nothing here yet</p>
      <h3 className="mt-1 text-[0.875rem] type-section-title leading-[17px] text-text-primary">
        Turn a meal you repeat into a one-tap log.
      </h3>
      <p className="mt-1 text-[0.75rem] type-meta leading-4 text-text-secondary">
        Add the ingredients once. ForkThis! works out each serving and keeps the recipe private to
        you.
      </p>
      <Link
        to="/recipes/new"
        className="mt-4 flex h-14 w-full items-center justify-center rounded-full border border-border-default bg-white text-sm type-button-secondary tracking-[-0.63px] text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus md:w-72"
      >
        Create your first recipe
      </Link>
    </div>
  ) : (
    <div className="mt-4 flex flex-col gap-4 rounded-[24px] bg-navy-soft px-5 py-5 sm:flex-row sm:items-center sm:px-6">
      <span
        className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-white text-brand-navy"
        aria-hidden
      >
        <Icon name="chefHat" size={23} color="currentColor" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="eyebrow text-[0.75rem]">Nothing here yet</p>
        <h3 className="mt-1 text-[1.125rem] type-section-title leading-6 tracking-[-0.45px] text-brand-navy">
          Turn a meal you repeat into a one-tap log.
        </h3>
        <p className="mt-1 text-[0.8125rem] leading-5 text-text-secondary">
          Add the ingredients once. ForkThis! works out each serving and keeps the recipe private to
          you.
        </p>
      </div>
      <Link
        to="/recipes/new"
        className="tap-44 relative inline-flex h-11 shrink-0 items-center justify-center gap-2 self-start rounded-full bg-primary px-5 text-[0.8125rem] type-button text-white sm:self-center"
      >
        <Icon name="plusSign" size={15} color="currentColor" />
        Create your first recipe
      </Link>
    </div>
  );

  const body = (
    <>
      {total === 0 ? (
        empty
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
