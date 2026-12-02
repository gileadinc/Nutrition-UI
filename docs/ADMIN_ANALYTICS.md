# Admin analytics and recipe review

How the console and the app use the backend's review and analytics APIs. Request and response schemas are in
Swagger (`/api/docs`); the backend notes are in its `docs/api-contract.md` under "Recipe Review and Admin Analytics".

## Recipe review

1. A signed-in person creates a recipe (`/api/custom-recipes/me`), then presses **Submit for review** on the recipe page.
   That calls `POST /api/custom-recipes/me/{recipeId}/submit` (no body). The recipe's `reviewStatus` becomes `IN_REVIEW`.
2. It appears in the admin **Review** tab (the queue reads every admin list and keeps `status: IN_REVIEW`; the
   "From users" chip narrows it to submissions from the app, which carry `submittedBy`).
3. A reviewer approves (`PATCH /api/admin/recipes/{id}/publish`) or rejects it with a note
   (`{ status: "REJECTED", reviewNotes }`). The author gets a `recipe_review` notification, and a rejected recipe can be
   edited and submitted again.

`reviewStatus` is `null | IN_REVIEW | PUBLISHED | REJECTED`; `409` means the recipe is already published and `400` that it
has no ingredients.

## What the app sends

So the backend can count people, visits, sources, countries and devices:

- Every API request carries `X-Platform: web`, and `X-Anonymous-Id` (a UUID kept in `localStorage`) when the person
  isn't signed in, plus `X-Guest-Session-Id` when they use a guest session. See `src/lib/api/client.ts` and `src/lib/analytics/anonymousId.ts`. **This is behind a flag**
  (`NEXT_PUBLIC_SEND_ANALYTICS_HEADERS=true`) because they are custom headers: a browser only sends them if the API's
  CORS preflight lists them in `Access-Control-Allow-Headers`. Dev allows `X-Platform`, `X-Anonymous-Id` and
  `X-Guest-Session-Id`; turn the flag on per environment only once that environment's API does too (prod still to confirm).
- When the site is opened, once per browser session, `src/components/Analytics/VisitTracker.tsx` calls
  `POST /api/analytics/events` with `{ type: "visit", source (utm_source), referrer, anonymousId }`. It skips `/admin`.

Views, searches, sources, countries and devices only count from the day tracking began; people, sign-ups and logs also
include earlier activity.

## What the console reads

All of `/api/admin/analytics/...` takes `?days=7|30|90` (the period picker). Each report loads on its own, so one
failing endpoint doesn't blank a page.

| Screen | Endpoints |
| --- | --- |
| Overview | `people/summary`, `people/retention`, `people/daily`, `search/empty`, plus `/api/admin/dashboard` totals and the catalogue lists |
| People | `people/summary`, `people/daily`, `people/sources`, `people/countries`, `people/devices`, `people/funnel`, `people/retention`, `logging/types`, `logging/meal-sources`, `app-downloads` |
| Content | `content` (most opened / least opened / never opened, by kind), `restaurants`, `search/empty`, plus the catalogue for ratings and fast hacks per restaurant |

## App downloads

The stores aren't queried. An admin enters each day's figure in the **App downloads** card on the People page, which
calls `PUT /api/admin/analytics/app-downloads` with `{ platform: "ios" | "android", date, downloads }`.
