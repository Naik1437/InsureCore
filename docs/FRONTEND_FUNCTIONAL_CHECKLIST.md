# Frontend functional checklist

Inventory is based on interactive elements in `web/app/workspace.tsx` and `web/app/forms.tsx`. These are control classes, not a count of every repeated DOM link or row. Synthetic accounts/data only.

## Control inventory and evidence

| Control class | Coverage | Result |
|---|---|---|
| Sign-in, invalid sign-in, sign-out | Valid sign-in/out for six roles; invalid credentials shown without entering a workspace | PASS, Playwright |
| Role navigation and workspace overview | Six role-specific workspaces; primary section link and notification route exercised | PASS, Playwright |
| Dashboard shortcuts and analytics | Visible in role screenshots; analytics API covered separately | PARTIAL, not every shortcut clicked |
| Search and status filter | Quote search by ID and empty result; expired policy filter; all six claim statuses submitted through UI and returned HTTP 200 | PASS for quotes, policies and claims |
| Pagination and list empty state | Seeded 21 synthetic quotes; UI Next loaded page 2 and Previous returned to page 1; empty search displayed “No records found” | PASS, targeted Playwright/API |
| Record detail open/close and action menu | Quote details opened/closed, then underwriter rejection executed; claim details opened for assessment and appeal | PASS for these paths; not every role/action pair |
| Create dialogs: open, keyboard focus, tab containment, cancel | Exercised for policyholder, agent and administrator; dialog fields have associated labels | PASS, Playwright |
| Dialog validation, submit loading, success and error | ActionDialog unit tests cover length rejection, accessible name, loading and duplicate-submit prevention; API tests cover invalid/failed requests | PARTIAL, not every form in browser |
| Product/customer create and admin controls | Admin created a unique product and synthetic policyholder; both appeared after backend writes/refetch | PASS for create; no edit control exists in the current UI |
| Agent quote form and quote actions | Agent created a quote using the new product/customer; underwriter declined it and the declined filter showed the persisted state | PASS, browser/API |
| Claim form, evidence and download | Policyholder submitted a claim, uploaded PDF, waited for worker readiness and downloaded `appeal.pdf` (HTTP 200) | PASS, browser/API |
| Claim assignment, rejection and appeal | Claims officer assigned and rejected the claim; policyholder appealed and saw persisted appealed status | PASS, browser/API |
| Notifications, retry and dismiss controls | Notification list GET returned 200; no per-notification retry/dismiss control is exposed. Toast Dismiss removed the success alert. Admin retried a failed synthetic document; API returned 200 and the worker restored Ready/download state | PASS for exposed controls; item-level notification action is not an A01 requirement and is not exposed |
| Endorsement and renewal actions | Agent requested endorsement, underwriter approved it, applied sum insured appeared in the policy details; agent renewed policy and listing confirmed persisted new policy | PASS, targeted Playwright/API |
| Administrative audit controls | Admin opened audit trail, GET returned 200 and synthetic quote/policy actions appeared in the table | PASS, targeted Playwright/API |
| Form boundary and keyboard access | Empty required product, claim, quote, and policyholder forms failed native validity; product invalid submit made no POST; Tab focus remained in dialogs and cancel closed them | PASS for these exposed forms; review/settlement action-dialog boundary combinations remain untested |
| Desktop and mobile layout | Six desktop screenshots in `docs/evidence/final-sprint/`; prior 390x844 mobile no-overflow check in `docs/evidence/prompt2/mobile/` | PASS for captured viewports |
| Console and failed network requests | Role smoke checks record page errors, console errors, failed requests, and HTTP 5xx | PASS, six workspaces |

## Counts

The source inventory contains **27 reusable interactive control classes**. Previously verified: **19**. Targeted remaining-control browser tests now cover the eight outstanding classes, bringing the checklist to **27/27 control classes exercised**, with narrower combinations still untested. Added browser suite: **5/5 passing tests** across focused invocations; the four prior targeted cases plus claims filters and claim/quote/customer required-field and keyboard checks. No application defect was found. A04 targeted API test additionally passed **1/1**. No pre-existing functional-controls or claim-appeal suite was rerun. This is class coverage, not exhaustive combination coverage.

## Open verification work

Latest focused test results: `tests/remaining-controls.spec.ts` **4/4 passed** across targeted invocations. `/api/ready` returned `ready` with PostgreSQL, Redis, storage, premium and analytics fulfilled. The original A01 objective in `ASSESSMENT_SOURCE.txt` does not require edit/update forms, and none are exposed in the current UI.

Remaining combinations: action-dialog validation/focus for each review and settlement operation, full claim-filter record-content assertions, and additional role/action pairs. Individual notification dismissal/retry is not exposed and is not mandatory in original A01. Endorsement/renewal, all claim status filter requests, policy filter, pagination, empty search, audit, retry/worker, notification-list retrieval, toast dismissal and tested form boundary/focus behavior have evidence. Tracked in [GitHub issue #2](https://github.com/Naik1437/InsureCore/issues/2).
