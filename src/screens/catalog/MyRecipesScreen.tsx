"use client";

import { ProductCardImage } from "@/components/Cards/ProductCard";
import { Icon } from "@/components/Icon";
import { Link, useBack } from "@/lib/nav";
import { recipeNutrition, useCustomRecipes } from "@/lib/store/customRecipes";

/** `/recipes/mine`: the person's own recipes as a plain list. */
export function MyRecipesScreen() {
  const recipes = useCustomRecipes();
  const back = useBack("/recipes");
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-xl flex-col">
      <header className="relative flex h-14 shrink-0 items-center justify-center px-2">
        <button
          type="button"
          aria-label="Back"
          onClick={back}
          className="absolute left-2 flex size-11 items-center justify-center rounded-full text-text-primary focus-visible:outline-2 focus-visible:outline-focus"
        >
          <Icon name="arrowBack" size={22} color="currentColor" />
        </button>
        <h1 className="text-[1.375rem] leading-7 text-brand-navy">My Recipes</h1>
        <Link
          to="/recipes/new"
          className="absolute right-2 flex min-h-11 items-center px-2 text-sm type-button text-primary"
        >
          Create a recipe
        </Link>
      </header>
      {recipes.length === 0 ? (
        <p className="flex flex-1 items-center justify-center text-sm type-item-title text-text-primary">
          No recipes yet.
        </p>
      ) : (
        <ul>
          {recipes.map((recipe) => (
            <li key={recipe.id}>
              <Link
                to={`/recipes/mine/${recipe.id}`}
                className="flex min-h-[72px] items-center gap-4 px-4 py-2 focus-visible:outline-2 focus-visible:outline-focus"
              >
                <span className="relative block size-14 shrink-0 overflow-hidden rounded-xl">
                  <ProductCardImage
                    src={recipe.photo}
                    fit="cover"
                    sizes="56px"
                    className="size-14"
                    fallback={
                      <span className="absolute inset-0 flex items-center justify-center bg-navy-soft text-primary">
                        <Icon name="chefHat" size={24} color="currentColor" />
                      </span>
                    }
                  />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-base text-text-primary">{recipe.title}</span>
                  <span className="block text-sm text-text-secondary">
                    {Math.round(recipeNutrition(recipe).perServing.calories)}kcal per serving
                  </span>
                </span>
                <Icon name="chevronRight" size={20} className="shrink-0 text-text-secondary" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
