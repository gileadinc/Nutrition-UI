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

These are defined in `TEST_PLAN.md`. They are executed by hand against the web app until a browser E2E runner (for example Playwright) is added; their results go in the same defect log.
