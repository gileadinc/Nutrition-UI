# ForkThis! QA: functional and API integration testing

Release gate: **at least 95% of the defined cases pass**, with every remaining failure logged as a Jira bug carrying a severity and an owner.

## What is automated

`npm run test:api` runs `tests/api/*.api.test.ts` against the real backend over HTTP (plain Node, no mocks). Every test name starts with `[ID][severity]`, for example `[TRK-006][S1]`. Each case checks status code, the `{ success, message, data }` envelope, required fields and types, and behaviour (not only "it responded").

| Prefix | Area | File |
|---|---|---|
| AUTH | Sign-in, sign-up, password reset, refresh, tokens, guest, OAuth | `auth.api.test.ts` |
| RCP | Recipes: list, detail, paging, search, sort, similar, data quality | `catalog.api.test.ts` |
| FH | Fast Hacks, restaurants, menu items | `catalog.api.test.ts` |
| SRCH | Discovery search and the food database | `catalog.api.test.ts` |
| PRF | Profile, preferences, allergies and diet filtering, notifications | `account.api.test.ts` |
| ONB | Onboarding sessions | `account.api.test.ts` |
| TRK | Tracking entries and the daily summary, signed-in and guest | `account.api.test.ts` |
| SAV | Saved items | `account.api.test.ts` |

Severity: **S1** blocker (a core flow breaks or data is exposed), **S2** major (wrong or unhelpful behaviour with a workaround), **S3** minor.

## Running it

```
npm run test:api     # writes qa-results/api-results.json
npm run qa:report    # verdict, qa-results/report.md, qa-results/jira-bugs.csv
```

Settings come from the shell or `.env`:

| Variable | Purpose |
|---|---|
| `QA_API_BASE_URL` | API root. Falls back to `NEXT_PUBLIC_API_BASE_URL`. |
| `QA_USER_EMAIL`, `QA_USER_PASSWORD` | A **dedicated QA account** on the target environment. Without it, every authenticated case is skipped and reported as skipped. Never use a real person's account. |
| `QA_ALLOW_WRITES=true` | Also run cases that create data (guest sessions, onboarding sessions, entries, saved items, profile edits). They clean up after themselves and restore the profile fields they change. Use a non-production environment. |
| `QA_DEFAULT_OWNER` | Owner written into the report for failures (default "TBD"). |

**Reading the verdict.** `PASS` needs the 95% rate over executed cases *and* no skipped cases. `INCOMPLETE` means the executed cases clear 95% but some were skipped, so the gate is not signed off. `FAIL` is below 95%. Skipped cases are never counted as passes.

**Failures become Jira bugs.** `qa-results/jira-bugs.csv` has one row per failure (Summary, Issue Type, Priority, Labels, Description) for Jira's CSV import. Nothing is filed automatically.

## Functional cases (user flows)

These are defined in `TEST_PLAN.md`. The smoke suite below covers the main happy path; the rest are executed by hand against the web app, with results in the same defect log.

## End-to-end smoke tests (NLA-68)

`tests/e2e/smoke.spec.ts` drives a real browser: landing and welcome, sign-up and sign-in forms, sign-in with the QA account, one journey (onboarding without an account, Home, a recipe, tracking, the profile), and then a recipe, a Fast Hack, tracking with meal logging, and the profile as a guest. Any API response of 400 or higher fails the test.

```
npx playwright install chromium   # once; or set E2E_BROWSER_CHANNEL=chrome to use installed Chrome
npm run test:e2e                  # local dev server on port 3000
E2E_BASE_URL=https://www.forkthisapp.com npm run test:e2e   # after a deployment
```

Set `E2E_USER_EMAIL` and `E2E_USER_PASSWORD` (or the `QA_USER_*` pair) to include sign-in; without them it is skipped. The tests create guest and onboarding sessions on the target backend.

The suite first checks that the target really is ForkThis!, so another project's server on port 3000 stops the run with a clear message.

**After a deployment:** `.github/workflows/smoke.yml` runs the suite against `https://www.forkthisapp.com` after a successful production deployment, or by hand from the Actions tab. Results and screenshots are kept for 90 days as the run's artifact. Add the `E2E_USER_EMAIL` and `E2E_USER_PASSWORD` repository secrets to include sign-in. Each run creates guest sessions on the production API.

**Release rule:** a smoke failure blocks the release until it has been reviewed. A test that only passes on retry is reported as flaky: note why before signing off. Creating an account is not automated (it needs the emailed code), so run FUN-001 by hand.

### Results by build

| Date | Build | Target | Result | Notes |
|---|---|---|---|---|
| 2026-12-28 | `dev` after `67dc598` | local, dev API | 5 passed, 1 flaky, 1 skipped | Flaky: intermittent `500` from guest entries and analytics events. Sign-in skipped (no QA account). |
| 2026-12-31 | `dev` after `e16c06f` | local on port 3100, dev API, browser CORS checks off | 5 passed, 1 failed, 1 skipped (over two runs) | Failed: the image API returned `503` for 2 recipe images. Sign-in skipped (no QA account). Not a release sign-off: CORS was not checked. |
| 2026-12-31 | `dev` after `d916911`, with image retry | local on port 3100, dev API, browser CORS checks off | 6 passed, 1 skipped | Failed images are retried. The image API still needs fixing. Sign-in skipped (no QA account). Not a release sign-off: CORS was not checked. |
