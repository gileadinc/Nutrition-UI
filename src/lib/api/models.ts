/**
 * Shared response models for the Nutrition backend. Nullable fields use
 * `| null` because the API returns explicit `null` for unset profile data.
 */

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
}

export interface Paginated<T> {
  items: T[];
  pagination: Pagination;
  /** Present on the allergy/diet-filtered list and search endpoints (NLA-160). */
  personalization?: Personalization;
}

/** Why nothing was filtered. `invalid_token`: refresh the token and ask again. */
export type PersonalizationReason = "not_signed_in" | "invalid_token" | "no_restrictions" | "turned_off";

/** What the backend did with the signed-in user's saved allergies and diet. */
export interface Personalization {
  applied: boolean;
  reason: PersonalizationReason | null;
  allergies?: string[];
  dietaryPreferences?: string[];
  /** Saved preferences that hide nothing (e.g. "high-protein"). */
  notApplied?: string[];
  /** Items left out because they conflict. */
  hiddenCount?: number;
}

/**
 * Set on items when a filter applied: `ingredients` = the ingredient list was checked,
 * `limited` = it has none, so only the name, description and ordering steps were.
 */
export type DietaryCheck = "ingredients" | "limited";

export type AllergenKey =
  | "milk"
  | "egg"
  | "peanut"
  | "tree_nut"
  | "wheat"
  | "gluten"
  | "soy"
  | "fish"
  | "shellfish"
  | "sesame";

/** Allergen flags on a recipe or Fast Hack. Only `verified` may be shown as fact. */
export interface AllergenInfo {
  status: "verified" | "needs_review" | "unknown";
  contains: AllergenKey[];
  mayContain: AllergenKey[];
  source?: string | null;
  notes?: string | null;
  updatedAt?: string | null;
}

export interface Recipe {
  id: string;
  title: string;
  description: string;
  calories: number;
  protein: number;
  carbs: number | null;
  fat: number | null;
  /** Which of the figures above are estimates, e.g. ["carbs", "fat"]. */
  estimatedNutrients?: string[];
  prepTimeMinutes: number;
  servings: number;
  goalTags: string[];
  category: string;
  imageUrl: string;
  ingredients: string[];
  steps: string[];
  /** Mean of all star ratings (1-5); null/absent when nobody has rated it. */
  averageRating?: number | null;
  ratingCount?: number;
  dietaryCheck?: DietaryCheck;
  allergens?: AllergenInfo;
  /** The signed-in person's allergies and diets this item conflicts with (one-item reads). */
  dietaryConflicts?: string[];
}

export interface MenuItem {
  id: string;
  restaurantId: string;
  restaurantName: string;
  name: string;
  description: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  goalTags: string[];
  swaps: string[];
  whatToOrder: string[];
  whyThisWorks: string;
  imageUrl: string;
  dietaryCheck?: DietaryCheck;
}

export interface Restaurant {
  id: string;
  name: string;
  city: string;
  state: string;
  distanceMiles: number;
  latitude: number | null;
  longitude: number | null;
  category: string;
  bestForGoals: string[];
  summary: string;
  testedOrderCount: number;
  imageUrl: string;
  menuItems?: MenuItem[];
}

export interface FastHack {
  id: string;
  title: string;
  description?: string;
  summary?: string;
  calories?: number;
  protein?: number;
  goalTags?: string[];
  imageUrl?: string;
  /** "The usual" order this hack replaces. All three are null until the backend has resolved it. */
  comparisonName?: string | null;
  comparisonCalories?: number | null;
  comparisonProtein?: number | null;
  /** The ordering steps, when the backend has them. */
  orderScript?: string[];
  dietaryCheck?: DietaryCheck;
  allergens?: AllergenInfo;
  /** The signed-in person's allergies and diets this item conflicts with (one-item reads). */
  dietaryConflicts?: string[];
  [key: string]: unknown;
}

export interface MacroTotals {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  waterMl?: number;
}

export interface DailySummary {
  date: string;
  entryCount: number;
  totals: MacroTotals;
  targets: MacroTotals;
  remaining: MacroTotals;
  progressPercent: MacroTotals;
}

export type MealType = "breakfast" | "lunch" | "dinner" | "snack";

export interface NutritionEntry {
  entryId: string;
  ownerType: string;
  ownerId: string;
  loggedAt: string;
  mealType: MealType;
  sourceType: string | null;
  sourceItemId: string | null;
  calories: number | null;
  protein: number | null;
  carbs: number | null;
  fat: number | null;
  waterMl: number | null;
  notes: string | null;
  createdAt: string | null;
  updatedAt: string | null;
}

export type SavedItemType = "recipe" | "order" | "fast_hack" | string;

export interface SavedItem {
  savedItemId: string;
  itemType: SavedItemType;
  itemId: string;
  title: string;
  subtitle: string | null;
  /** Collections (folders) this item is filed in. */
  collectionIds?: string[];
  createdAt: string | null;
}

/** A named folder of saved items. */
export interface SavedCollection {
  collectionId: string;
  name: string;
  description: string | null;
  /** Single emoji, or null. */
  emoji: string | null;
  itemCount: number;
  /** Up to four most recently saved items, for cover thumbnails. */
  previewItems: SavedItem[];
  createdAt: string;
  updatedAt: string;
}

/** `GET .../collections/{id}`: the collection plus a page of its saved items. */
export interface SavedCollectionDetail extends SavedCollection {
  items: SavedItem[];
  pagination: Pagination;
}

export interface RatingDistribution {
  "1": number;
  "2": number;
  "3": number;
  "4": number;
  "5": number;
}

export interface RecipeRatingSummary {
  recipeId: string;
  /** null when there are no ratings. */
  averageRating: number | null;
  ratingCount: number;
  distribution: RatingDistribution;
}

/** One person's rating of a recipe (also the shape of review rows). */
export interface RecipeRating {
  recipeId: string;
  rating: number;
  review: string | null;
  /** Reviewer's first name; may be absent. */
  authorName?: string | null;
  createdAt: string;
  updatedAt: string;
}

/** `GET /api/recipes/{id}/ratings`: summary + reviews page (newest first). */
export interface RecipeRatingsPage extends Paginated<RecipeRating> {
  summary: RecipeRatingSummary;
}

/** `GET/PUT /api/recipes/{id}/ratings/me`. `rating` is null when not rated. */
export interface MyRecipeRating {
  rating: RecipeRating | null;
  summary: RecipeRatingSummary;
}

export interface NotificationPrefs {
  enabled: boolean;
  mealReminders: boolean;
  goalUpdates: boolean;
  productUpdates?: boolean;
}

export interface PrivacyPrefs {
  analytics: boolean;
  personalizedRecommendations: boolean;
  locationServices?: boolean;
}

export interface Preferences {
  notifications: NotificationPrefs;
  privacy: PrivacyPrefs;
  nutritionTargets: MacroTotals;
}

export interface Profile {
  userId: string;
  email: string;
  displayName: string | null;
  givenName: string | null;
  familyName: string | null;
  dateOfBirth: string | null;
  sex: string | null;
  age: number | null;
  heightCm: number | null;
  weightKg: number | null;
  goal: string | null;
  unitsPreference: string | null;
  activityLevel: string | null;
  surgicalContext: string | null;
  dietaryPreferences: string[] | null;
  allergies: string[] | null;
  preferences: Preferences;
  lastLoginAt: string | null;
}

export interface AppNotification {
  id: string;
  title: string;
  body?: string;
  read: boolean;
  createdAt: string;
  [key: string]: unknown;
}

export interface OnboardingSession {
  sessionId: string;
  status: string;
  currentStep: number;
  goal: string | null;
  dateOfBirth: string | null;
  age: number | null;
  heightCm: number | null;
  weightKg: number | null;
  unitsPreference: string | null;
  sex: string | null;
  surgicalContext: string | null;
  activityLevel: string | null;
  completedSteps: number[];
  isCompleted: boolean;
}

export interface QuickAction {
  key: string;
  label: string;
  requiresAccount?: boolean;
}

export interface GuestHome {
  greeting: string;
  promptTitle: string;
  featuredRecipes: Recipe[];
  featuredRestaurants: Restaurant[];
  quickActions: QuickAction[];
  suggestedSearches: string[];
}

export interface HomeGuidance {
  showOnboardingGuidance: boolean;
  showQuickTour: boolean;
  showTrackingGuidance: boolean;
}

/** One entry of `recentlyViewed` on the home feed, newest first. Only recorded for signed-in users. */
export interface RecentlyViewedItem {
  contentKind: string;
  contentId: string;
  viewCount: number;
  lastViewedAt: string;
}

export interface HomeFeed {
  greeting: string;
  goal: string | null;
  todayProgress: DailySummary;
  recentlyViewed?: RecentlyViewedItem[];
  recommendations: {
    recipes: Recipe[];
    restaurants?: Restaurant[];
    /** AI-picked fast hacks. Items picked by the AI carry a reason, e.g. "Based on items you recently viewed". */
    fastHacks?: FastHack[];
    /** "ai" when the AI made the picks, "rules" for the rule-based fallback. */
    source?: "ai" | "rules";
    /** AI summary of the picks (strategy etc.); shape is backend-defined. */
    summary?: unknown;
    [key: string]: unknown;
  };
  guidance?: HomeGuidance;
  [key: string]: unknown;
}

/* ------------------------------------------------------------------ Shopping lists */

export interface ShoppingListItem {
  itemId: string;
  name: string;
  quantity: number | null;
  unit: string | null;
  category: string | null;
  recipeId: string | null;
  notes: string | null;
  checked: boolean;
  position: number;
  createdAt: string;
  updatedAt: string;
}

export interface ShoppingList {
  listId: string;
  name: string;
  items: ShoppingListItem[];
  itemCount: number;
  checkedCount: number;
  /** Increments on every change. */
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface ShoppingListItemInput {
  itemId?: string;
  name: string;
  quantity?: number | null;
  unit?: string | null;
  category?: string | null;
  recipeId?: string | null;
  notes?: string | null;
  checked?: boolean;
}

export type ShoppingListItemPatch = Partial<Omit<ShoppingListItemInput, "itemId">> & {
  position?: number;
};

/* ------------------------------------------------------------------ Medication */

export type MedicationFrequency = "daily" | "weekly" | "as_needed";

export interface MedicationSchedule {
  scheduleId: string;
  name: string;
  dosage: string | null;
  form: string | null;
  instructions: string | null;
  frequency: MedicationFrequency;
  /** Local 24h "HH:mm" in `timezone`. */
  timesOfDay: string[];
  /** 0 = Sunday ... 6 = Saturday. */
  daysOfWeek: number[];
  startDate: string;
  endDate: string | null;
  timezone: string;
  remindersEnabled: boolean;
  reminderLeadMinutes: number;
  isActive: boolean;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface MedicationScheduleInput {
  name: string;
  dosage?: string | null;
  form?: string | null;
  instructions?: string | null;
  frequency: MedicationFrequency;
  timesOfDay?: string[];
  daysOfWeek?: number[];
  startDate?: string;
  endDate?: string | null;
  timezone?: string;
  remindersEnabled?: boolean;
  reminderLeadMinutes?: number;
  isActive?: boolean;
  notes?: string | null;
}

export type MedicationDoseStatus = "taken" | "pending" | "missed";

export interface MedicationDose {
  scheduleId: string;
  name: string;
  dosage: string | null;
  instructions: string | null;
  /** YYYY-MM-DD */
  date: string;
  /** "HH:mm" */
  time: string;
  remindAt: string;
  timezone: string;
  status: MedicationDoseStatus;
  /** Tracking entry created when the dose was logged (delete it to undo). */
  takenEntryId: string | null;
  takenAt: string | null;
}

export interface MedicationReminders {
  doses: MedicationDose[];
  asNeeded: unknown[];
}
