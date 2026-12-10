# Plan general

`general-plan.js` replaces the general planning matrix with the approved overview and wave views. Both views aggregate the same action objects. Six wave stages remain visible while the Kanban is filtered. Managers/admins can drag cards, change status, or edit owner, dates and notes; viewers can inspect only.

The private initial import contains 117 tasks in 13 stages from `01_Plan_General_de_Actividades_Rediseño_Documental.cleaned.xlsx`, with 84 completed tasks at the supplied reference date (6 November 2026). Task counts, rather than the workbook's incomplete total formula, determine progress. No task block exists for monitoring/control, so that phase shows S/D. Documentation metrics remain in Reports. Copied Ola 3 references in the Ola 4/5 task titles are displayed with their correct wave name.

The source stays in `afal_import_trial.general_plan_source`; personal data is not embedded in public assets. `general-plan.sql` defines the authenticated read/write RPCs, private tables, optimistic per-action versions and append-only write history. The initial source seed is deliberately excluded from this public repository. Existing project calendars and architecture records are not rewritten.

Data loads once when opening Plan general, with an explicit refresh. Each save writes one action patch. There is no polling, architecture aggregation or per-card read. Failed writes leave the shared action unchanged; the detail form retains unsaved input. Version conflicts require refreshing before retrying.

Gantt dates use the configured kickoff and independent week 1. Tasks that name a week follow that calendar unless individual dates are supplied. Unscheduled tasks show “Por programar”; the Excel stage dates remain labeled as the baseline. No illustrative dates from the proposal are imported.

Validation: `node tests/general-plan.cjs` exercises 631 synthetic procedures, lazy reads, global/wave/status synchronization, failed-save rollback, persistent owner/date changes, independent kickoff/week 1 and viewer permissions. `PLAN_DATA` may point to a private source fixture for the full 117-action import. Database checks were performed in rolled-back transactions for successful saves, version conflicts, invalid status/date values, anonymous access and viewer write denial.
