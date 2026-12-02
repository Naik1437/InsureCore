# Frontend functional checklist

Inventory is based on interactive elements in `web/app/workspace.tsx` and `web/app/forms.tsx`. These are control classes, not a count of every repeated DOM link or row. Synthetic accounts/data only.

## Control inventory and evidence

| Control class | Coverage | Result |
|---|---|---|
| Sign-in, invalid sign-in, sign-out | Valid sign-in/out for six roles; invalid credentials shown without entering a workspace | PASS, Playwright |
| Role navigation and workspace overview | Six role-specific workspaces; primary section link and notification route exercised | PASS, Playwright |
| Dashboard shortcuts and analytics | Visible in role screenshots; analytics API covered separately | PARTIAL, not every shortcut clicked |
| Search and status filter | Quote search by ID and empty result; expired policy filter returned empty state | PASS for quotes and policies; claim filters remain untested |
| Pagination and list empty state | Seeded 21 synthetic quotes; UI Next loaded page 2 and Previous returned to page 1; empty search displayed “No records found” | PASS, targeted Playwright/API |
| Record detail open/close and action menu | Quote details opened/closed, then underwriter rejection executed; claim details opened for assessment and appeal | PASS for these paths; not every role/action pair |
| Create dialogs: open, keyboard focus, tab containment, cancel | Exercised for policyholder, agent and administrator; dialog fields have associated labels | PASS, Playwright |
| Dialog validation, submit loading, success and error | ActionDialog unit tests cover length rejection, accessible name, loading and duplicate-submit prevention; API tests cover invalid/failed requests | PARTIAL, not every form in browser |
| Product/customer create and admin controls | Admin created a unique product and synthetic policyholder; both appeared after backend writes/refetch | PASS for create; no edit control exists in the current UI |
| Agent quote form and quote actions | Agent created a quote using the new product/customer; underwriter declined it and the declined filter showed the persisted state | PASS, browser/API |
| Claim form, evidence and download | Policyholder submitted a claim, uploaded PDF, waited for worker readiness and downloaded `appeal.pdf` (HTTP 200) | PASS, browser/API |
| Claim assignment, rejection and appeal | Claims officer assigned and rejected the claim; policyholder appealed and saw persisted appealed status | PASS, browser/API |
| Notifications, retry and dismiss controls | Notification list GET returned 200; no per-notification retry/dismiss control is exposed. Toast Dismiss removed the success alert. Admin retried a failed synthetic document; API returned 200 and the worker restored Ready/download state | PARTIAL: notification item-level dismissal is unsupported |
| Endorsement and renewal actions | Agent requested endorsement, underwriter approved it, applied sum insured appeared in the policy details; agent renewed policy and listing confirmed persisted new policy | PASS, targeted Playwright/API |
| Administrative audit controls | Admin opened audit trail, GET returned 200 and synthetic quote/policy actions appeared in the table | PASS, targeted Playwright/API |
| Form boundary and keyboard access | Empty required product form failed native validity and produced no POST; Tab focus remained within open dialog; cancel closed it | PASS for tested product dialog; other forms remain untested |
| Desktop and mobile layout | Six desktop screenshots in `docs/evidence/final-sprint/`; prior 390x844 mobile no-overflow check in `docs/evidence/prompt2/mobile/` | PASS for captured viewports |
| Console and failed network requests | Role smoke checks record page errors, console errors, failed requests, and HTTP 5xx | PASS, six workspaces |

## Counts

The source inventory contains **27 reusable interactive control classes**. Previously verified: **19**. Newly verified in this pass: **7 classes**, bringing the total to **26/27**. The added targeted suite has **4/4 passing tests** (pagination/search/policy filter; endorsement/approval/renewal; admin audit/notification list/form boundary/keyboard/toast dismissal; document retry and worker recovery). No application defect was found; test-locator and timing assumptions were corrected during test authoring. No pre-existing functional-controls or claim-appeal suite was rerun. This is not full functional coverage.

## Open verification work

Latest focused test results: `tests/remaining-controls.spec.ts` **4/4 passed** across targeted invocations. `/api/ready` returned `ready` with PostgreSQL, Redis, storage, premium and analytics fulfilled. The original A01 objective in `ASSESSMENT_SOURCE.txt` does not require edit/update forms, and none are exposed in the current UI.

Remaining unverified: claim record-type filters; per-notification dismissal/retry (no such control exists in the current UI); other form classes' boundary/focus behavior; and remaining role/action combinations. Endorsement and renewal flows, policy filter, pagination, empty search, audit view, failed-document retry, notification list retrieval, toast dismissal and tested form keyboard/boundary behavior now have browser/backend evidence. Tracked in [GitHub issue #2](https://github.com/Naik1437/InsureCore/issues/2).
