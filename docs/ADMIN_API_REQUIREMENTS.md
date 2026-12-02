# Admin API: endpoints still needed

The admin console (`/admin`) shows **live API data only**. Anything below that the backend can't report yet is
listed on screen under "Not tracked yet" instead of being filled with made-up numbers.

Checked against the backend OpenAPI spec (`/docs-json`). Today the admin API only offers:

- `GET /api/admin/analytics/overview`: all-time totals (`users`, `onboardingSessions`, `nutritionLogs`, `savedItems`,
  `recipes`, `restaurants`, `menuItems`, `fastHacks`).
- `GET /api/admin/dashboard`: the same `overview` plus `catalog` and `engagement` (documented only by example:
  `usersWhoLogged`, `averageLogsPerUser`, `savedItemsPerUser`, `totalItems`, `restaurantsWithMenus`,
  `averageMenuItemsPerRestaurant`).
- `GET|POST /api/admin/{recipes|restaurants|menu-items|fast-hacks}`, `GET|PATCH|DELETE .../{id}`,
  `PATCH .../{id}/publish`.

All endpoints below are admin-only (same auth as the rest of `/api/admin`), use the usual
`{ success, data }` envelope, and take `?days=7|30|90` unless stated. Every "change" is the percent change against the
previous period of equal length.

## 1. Submit a user recipe for review

Users can create recipes under `/api/custom-recipes/me`, but nothing lets them offer one to the catalogue, and only
admin calls can create `IN_REVIEW` items. So a recipe a person "submits" can never reach the admin Review tab.

| Endpoint | Purpose |
| --- | --- |
| `POST /api/custom-recipes/me/{recipeId}/submit` (user auth) | Copies the custom recipe into the catalogue with `status: "IN_REVIEW"`, `submittedBy` (id + display name) and `submittedAt`. Returns `{ recipeId, reviewStatus }`. Re-submitting an edited recipe replaces the pending copy. |
| `GET /api/custom-recipes/me/{recipeId}` | Add `reviewStatus` (`NONE \| IN_REVIEW \| APPROVED \| REJECTED`) and `reviewNotes` so the author sees the outcome. |
| `PATCH /api/admin/recipes/{id}/publish` (exists) | Reviewers keep using it; on `REJECTED` the `reviewNotes` should reach the author through `/api/profile/me/notifications`. |

Admin list items should also expose `submittedBy`, `submittedAt` and `updatedAt` (the console reads these for the
"waiting N days" badge and the author name).

## 2. People

| Endpoint | Returns |
| --- | --- |
| `GET /api/admin/analytics/people/daily` | `{ points: [{ date, activePeople, newPeople, visits }], previous: [...] }`, one point per day. |
| `GET /api/admin/analytics/people/summary` | `{ active, activeChange, newPeople, newChange, visits, visitsChange, returning, guests, loggingRate }`. |
| `GET /api/admin/analytics/people/sources` | `[{ source, visits }]` (organic, TikTok, Instagram, search, direct …). |
| `GET /api/admin/analytics/people/countries` | `[{ country, people }]`. |
| `GET /api/admin/analytics/people/devices` | `[{ device: "ios" \| "android" \| "web", people }]`. |
| `GET /api/admin/analytics/people/funnel` | `{ signedUp, openedApp, savedSomething }`. |
| `GET /api/admin/analytics/people/retention` | `{ finishedSetup, returnedWeekAfter }` as counts and percentages. |
| `GET /api/admin/analytics/app-downloads` | `{ ios, android }` (store figures, if available). |

## 3. What people log

| Endpoint | Returns |
| --- | --- |
| `GET /api/admin/analytics/logging/types` | `[{ type: "meal" \| "water" \| "weigh_in" \| "nutrient" \| "activity" \| "medication", entries }]`. |
| `GET /api/admin/analytics/logging/meal-sources` | `[{ source: "fast_hack" \| "food_list" \| "recipe" \| "custom_recipe", meals }]` (`sourceType` already exists on tracking entries). |

## 4. Content performance

| Endpoint | Returns |
| --- | --- |
| `GET /api/admin/analytics/content?kind=recipes\|fast-hacks&sort=views\|saves&limit=` | `[{ id, kind, name, views, saves, change }]`, `change` being the percent change in views. Also used for "least opened" (`order=asc`) and "never opened". |
| `GET /api/admin/analytics/restaurants` | `[{ id, name, searchMentions, pageViews }]`. |
| `GET /api/admin/analytics/search/empty` | `{ total, share, terms: [{ term, count }] }`, searches that returned nothing, most common first. |

Needs view and search events captured by the app (e.g. `POST /api/events` or server-side logging on the detail and
search endpoints).

## 5. Dashboard `catalog` / `engagement` blocks

Please document them in the OpenAPI schema (typed fields instead of `object`). The console reads
`engagement.usersWhoLogged`, `engagement.averageLogsPerUser`, `engagement.savedItemsPerUser`,
`catalog.restaurantsWithMenus` and `catalog.averageMenuItemsPerRestaurant`, and lists any other numeric fields it finds.

Ratings: admin recipe items should include `averageRating` and `ratingCount` (the public recipe API already does).
The Content page's "Highest rated recipes" list uses them and stays empty until they are present.
