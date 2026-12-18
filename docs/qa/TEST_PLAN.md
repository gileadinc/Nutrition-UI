# Test plan

Automated API cases are in `tests/api` (IDs match the test names). Functional cases (FUN) are manual UI flows. **Type**: P positive, N negative, E edge. **Pri**: S1 blocker, S2 major, S3 minor.

## 1. Functional cases (web app, signed-out and signed-in)

| ID | Flow | Type | Steps | Expected | Pri |
|---|---|---|---|---|---|
| FUN-001 | Sign up | P | Create an account with a valid email and strong password | Confirmation step shown; code accepted; lands in onboarding | S1 |
| FUN-002 | Sign up | N | Existing email; weak password; empty fields | Inline field errors, no account created, input kept | S2 |
| FUN-003 | Sign in | P | Valid credentials | Lands on home; session survives a reload | S1 |
| FUN-004 | Sign in | N | Wrong password; unknown email | One clear message, no hint which part was wrong | S1 |
| FUN-005 | Sign in | E | Open a protected page while signed out | Redirect to sign-in with `next`; returns there after sign-in | S2 |
| FUN-006 | Session | E | Let the token expire (or revoke it), then act | Refreshes silently, or sends to sign-in without losing the page | S2 |
| FUN-007 | Forgot / reset password | P/N | Request a code, use a wrong code, then the right code | Wrong code rejected with a message; right code sets the password | S2 |
| FUN-008 | Onboarding | P | Complete every step as a guest, then sign up | Answers carried into the account (guest migration) | S1 |
| FUN-009 | Onboarding | N/E | Invalid age/height/weight; back and forward between steps | Validation messages; earlier answers kept | S2 |
| FUN-010 | Recipes | P | Browse, search, filter by goal, open a recipe | List loads, results match, detail shows ingredients, steps, macros | S1 |
| FUN-011 | Recipes | E | Search with no matches; very long text; special characters | Empty state with a way back; no crash | S3 |
| FUN-012 | Allergy / diet filter | P | Save an allergy, view recipes and Fast Hacks | Conflicting items hidden; "hidden N" notice; "show all" works | S1 |
| FUN-013 | Fast Hacks | P | Browse, open a hack, see the order steps and the swap | Detail matches the list; restaurant link works | S1 |
| FUN-014 | Fast Hacks | E | Open a removed hack link | Not-found page with a way home, not a blank screen | S2 |
| FUN-015 | Search | P/E | Natural language ("chicken under 400 calories"); gibberish | Filter applied and shown; gibberish gives a helpful fallback | S2 |
| FUN-016 | Tracking | P | Log a meal, edit it, delete it | Totals and rings update each time | S1 |
| FUN-017 | Tracking | N/E | Negative or huge calories; no meal type; log water only | Validation message; nothing saved on error | S2 |
| FUN-018 | Tracking (guest) | P | Log as a guest, then create an account | Guest entries appear in the account | S1 |
| FUN-019 | Profile | P | Edit name and body details; change units | Saved, shown after a reload, targets recalculated | S1 |
| FUN-020 | Profile | N | Invalid values; discard changes | Errors shown; discard restores | S2 |
| FUN-021 | Profile | P | Export data; delete account (QA account only) | Export downloads; deletion signs out and blocks sign-in | S2 |
| FUN-022 | Saved items | P | Save a recipe and a Fast Hack, open Saved, remove | Appears and disappears in Saved and on the item | S1 |
| FUN-023 | Saved items | E | Save the same item twice; save while signed out | One entry; signed-out prompts for an account | S2 |
| FUN-024 | Network | E | Go offline, or make the API return 500 | Friendly error with retry; no raw error text | S2 |
| FUN-025 | Accessibility | E | Keyboard-only through sign-in, search and log a meal | Visible focus, labelled fields, errors announced | S2 |

## 2. API integration cases (automated)

See the file list in `README.md`. The suite has 87 defined cases; 33 need a QA account or write access and report as skipped until those are provided. Positive, negative and edge coverage per area:

- **AUTH** (20): valid and invalid sign-in, validation errors, sign-up guards, reset, refresh, missing/malformed/empty tokens, OAuth, guest.
- **RCP** (16) and **FH** (11): list, detail, 404, paging, past-the-end page, limits, search incl. injection-style input, sort, similar items, schema and data quality.
- **SRCH** (8): typed results, empty and gibberish queries, natural-language filters, food database.
- **PRF** (8), **ONB** (5), **TRK** (12), **SAV** (7): auth required, schema, create/read/update/delete round trips, invalid input, duplicates, unknown ids, allergy filtering.

## 3. Defect log

Failures from `npm run qa:report` go to Jira with the severity above. Each needs an owner at triage.

| Severity | Meaning | Release rule |
|---|---|---|
| S1 Blocker | Core flow broken, data exposed or lost | Must be fixed before sign-off |
| S2 Major | Wrong behaviour with a workaround | Fix, or sign-off with a named owner and date |
| S3 Minor | Cosmetic or data-quality | May ship; track |
