# Frontend functional checklist

Inventory is based on interactive elements in `web/app/workspace.tsx` and `web/app/forms.tsx`. These are control classes, not a count of every repeated DOM link or row. Synthetic accounts/data only.

## Control inventory and evidence

| Control class | Coverage | Result |
|---|---|---|
| Sign-in, invalid sign-in, sign-out | Valid sign-in/out for six roles; invalid credentials shown without entering a workspace | PASS, Playwright |
| Role navigation and workspace overview | Six role-specific workspaces; primary section link and notification route exercised | PASS, Playwright |
| Dashboard shortcuts and analytics | Visible in role screenshots; analytics API covered separately | PARTIAL, not every shortcut clicked |
| Search and status filter | Search presence checked for underwriter, claims and finance; lifecycle searches records | PARTIAL, all filters not exercised |
| Pagination and list empty state | Components present | NOT TESTED end to end |
| Record detail open/close and action menu | Lifecycle opens quote/claim records and executes decisions/actions | PARTIAL, not every action/role pair |
| Create dialogs: open, keyboard focus, tab containment, cancel | Exercised for policyholder, agent and administrator; dialog fields have associated labels | PASS, Playwright |
| Dialog validation, submit loading, success and error | ActionDialog unit tests cover length rejection, accessible name, loading and duplicate-submit prevention; API tests cover invalid/failed requests | PARTIAL, not every form in browser |
| Product/customer CRUD and admin controls | Admin product create dialog opens; no write was made in smoke test | NOT TESTED end to end |
| Evidence upload, processing and download | Synthetic PDF upload, worker ready state and authorized download | PASS, lifecycle E2E/API |
| Appeal and claim rejection controls | Backend lifecycle and authorization tested; portal control combinations not fully exercised | PARTIAL |
| Notifications, retry and dismiss controls | Notification route verified; retry/dismiss not exercised | PARTIAL |
| Desktop and mobile layout | Six desktop screenshots in `docs/evidence/final-sprint/`; prior 390x844 mobile no-overflow check in `docs/evidence/prompt2/mobile/` | PASS for captured viewports |
| Console and failed network requests | Role smoke checks record page errors, console errors, failed requests, and HTTP 5xx | PASS, six workspaces |

## Counts

The source inventory contains **27 reusable interactive control classes**. The role browser suite covers **10 classes end to end or by targeted assertion**: login success/failure, logout, role navigation, notification navigation, create-dialog open/cancel, dialog focus/tab behavior, search visibility, and console/network/error responses. It passed **6/6 role cases** plus **1/1 invalid-login case** in separate focused runs. A real-browser JavaScript coverage workflow passed **1/1**; the existing lifecycle passed **1/1** in the preceding verified run. The other **17 classes** remain partly or wholly untested; this is not full functional coverage.

## Open verification work

Exercise every record-action variant, all search/filter/pagination combinations, each administration write form, appeal/rejection portal paths, keyboard review on every form, automated contrast checks, and responsive widths beyond the captured desktop and 390x844 views. Tracked in [GitHub issue #2](https://github.com/Naik1437/InsureCore/issues/2).
