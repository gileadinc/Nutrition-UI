export { apiClient, rawRequest } from "./client";
export type { RequestOptions, RawResponse } from "./client";
export { ApiError, isApiError } from "./ApiError";
export type { ApiErrorKind, ApiErrorOptions } from "./ApiError";
export { getErrorMessage } from "./getErrorMessage";
export type {
  ApiEnvelope,
  ApiSuccessEnvelope,
  ApiErrorEnvelope,
  ApiErrorBody,
  ApiErrorDetails,
} from "./types";

export * from "./models";
export { toQuery } from "./endpoints/query";
export type { ListParams } from "./endpoints/query";

export * as adminApi from "./endpoints/admin";
export type { AdminAnalytics, AdminContentKind, AdminDashboard, AdminItem, AdminPayload } from "./endpoints/admin";
export * as authApi from "./endpoints/auth";
export * as recipesApi from "./endpoints/recipes";
export * as eatOutApi from "./endpoints/eatOut";
export * as discoveryApi from "./endpoints/discovery";
export * as trackingApi from "./endpoints/tracking";
export * as savedItemsApi from "./endpoints/savedItems";
export * as collectionsApi from "./endpoints/collections";
export * as ratingsApi from "./endpoints/ratings";
export * as shoppingListsApi from "./endpoints/shoppingLists";
export * as medicationApi from "./endpoints/medication";
export * as profileApi from "./endpoints/profile";
export * as fitnessApi from "./endpoints/fitness";
export * as foodsApi from "./endpoints/foods";
export * as analyticsApi from "./endpoints/analytics";
export * as nutritionApi from "./endpoints/nutrition";
export * as adminChecksApi from "./endpoints/adminContentChecks";
export * as adminImagesApi from "./endpoints/adminImages";
export type {
  Macros,
  NutritionResult,
  NutritionIngredientInput,
  FoodSearchItem,
} from "./endpoints/nutrition";
export type { ImagePreview, ImageAssetType, ImageEntityType, ImageModel } from "./endpoints/adminImages";
export * as customRecipesApi from "./endpoints/customRecipes";
export type { BodyLog, BodyLogInput, WeighIn, Workout } from "./endpoints/fitness";
export type { Food } from "./endpoints/foods";
export type { CustomRecipeInput, CustomRecipeIngredientInput, RecipeReviewStatus, ServerCustomRecipe } from "./endpoints/customRecipes";
export * as onboardingApi from "./endpoints/onboarding";
export * as ageGateApi from "./endpoints/ageGate";
export type {
  CollectionInput,
  CollectionPatch,
  CollectionDetailParams,
} from "./endpoints/collections";
export type { UpsertRatingInput } from "./endpoints/ratings";
export type {
  AccountPrompt,
  DiscoverySearchResult,
  FeatureGate,
} from "./endpoints/discovery";
export type {
  FirstTimeState,
  MealRecommendation,
  MealRecommendations,
  Momentum,
} from "./endpoints/tracking";
export type {
  CookingState,
  CookingStateUpdate,
  ExperienceState,
} from "./endpoints/profile";
export * as feedbackApi from "./endpoints/feedback";
export type { Feedback, FeedbackCategory, FeedbackStatus } from "./endpoints/feedback";
