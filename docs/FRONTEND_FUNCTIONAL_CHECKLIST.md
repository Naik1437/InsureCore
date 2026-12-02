# Frontend functional checklist

Inventory is based on interactive elements in `web/app/workspace.tsx` and `web/app/forms.tsx`. These are control classes, not a count of every repeated DOM link or row. Synthetic accounts/data only.

## Control inventory and evidence

| Control class | Coverage | Result |
|---|---|---|
| Sign-in, invalid sign-in, sign-out | Valid sign-in/out for six roles; invalid credentials shown without entering a workspace | PASS, Playwright |
| Role navigation and workspace overview | Six role-specific workspaces; primary section link and notification route exercised | PASS, Playwright |
| Dashboard shortcuts and analytics | Visible in role screenshots; analytics API covered separately | PARTIAL, not every shortcut clicked |
| Search and status filter | Underwriter searched a newly created quote by ID; pending and declined filters returned the expected persisted record | PASS for quotes; other list filters remain untested |
| Pagination and list empty state | Previous/Next disabled correctly on a one-row filtered result | PARTIAL; forward-page behavior and empty state not exercised |
| Record detail open/close and action menu | Quote details opened/closed, then underwriter rejection executed; claim details opened for assessment and appeal | PASS for these paths; not every role/action pair |
| Create dialogs: open, keyboard focus, tab containment, cancel | Exercised for policyholder, agent and administrator; dialog fields have associated labels | PASS, Playwright |
| Dialog validation, submit loading, success and error | ActionDialog unit tests cover length rejection, accessible name, loading and duplicate-submit prevention; API tests cover invalid/failed requests | PARTIAL, not every form in browser |
| Product/customer create and admin controls | Admin created a unique product and synthetic policyholder; both appeared after backend writes/refetch | PASS for create; no edit control exists in the current UI |
| Agent quote form and quote actions | Agent created a quote using the new product/customer; underwriter declined it and the declined filter showed the persisted state | PASS, browser/API |
| Claim form, evidence and download | Policyholder submitted a claim, uploaded PDF, waited for worker readiness and downloaded `appeal.pdf` (HTTP 200) | PASS, browser/API |
| Claim assignment, rejection and appeal | Claims officer assigned and rejected the claim; policyholder appealed and saw persisted appealed status | PASS, browser/API |
| Notifications, retry and dismiss controls | Notification route verified; retry/dismiss not exercised | PARTIAL |
| Desktop and mobile layout | Six desktop screenshots in `docs/evidence/final-sprint/`; prior 390x844 mobile no-overflow check in `docs/evidence/prompt2/mobile/` | PASS for captured viewports |
| Console and failed network requests | Role smoke checks record page errors, console errors, failed requests, and HTTP 5xx | PASS, six workspaces |

## Counts

The source inventory contains **27 reusable interactive control classes**. **Previously exercised: 10. Newly exercised: 9** (admin product/customer creation, quote search, status filtering, pagination boundary, record open/close, underwriter rejection, actual document download, claims rejection and policyholder appeal). **Total verified: 19; remaining partial or unverified: 8.** The two new grouped Playwright workflows passed **2/2**. The admin-created records and all quote/claim decisions persisted and were visible after query refresh. The earlier six-role, invalid-login and lifecycle results were reused without repeating the six-role navigation suite. This is not full functional coverage.

## Open verification work

Remaining: test every search/filter and actual multi-page transition, all remaining role/action combinations, administrative audit and other write forms, retry/dismiss controls, invalid-form responses in browser, keyboard/focus on each form, contrast and additional responsive widths. The UI has no edit forms/actions to exercise. Existing endorsement, renewal and settlement tests cover only the paths already documented in previous evidence; remaining role combinations are not claimed complete. Tracked in [GitHub issue #2](https://github.com/Naik1437/InsureCore/issues/2).
