# Phase 18 – Dead-End Screens and Stuck States (Manual UI QA)

Date: 2026-12-16

## 1. Scope and result

Checked the places where a user could get stuck or reach a screen with no next step. Found four dead ends that need a fix. No blank or broken pages were seen.

| # | Where | Steps | What happens | Severity |
|---|---|---|---|---|
| D-01 | Doctor queue (`/doctor/sessions`), Today filter | Reschedule a session to a later date (Phase 9). Open Today's queue as doctor. | Old RESCHEDULED row stays in queue. Clicking it opens the workspace for a session that moved; no action is possible from there. Ref: P10-01. | Medium |
| D-02 | Doctor workspace for a doctor with no login | Admin assigns Dr. Arjun Nair to a session. | Session stays SCHEDULED. No one can complete it from the UI. Admin cannot record the outcome either. Ref: P12-01. | High |
| D-03 | Therapy case detail | Try to close a finished case. | No Complete / Discontinue button. Case stays ACTIVE with no next step. Ref: P13-01. | Medium |
| D-04 | OP consultation / clinical records as doctor | Log in as doctor, open OP consultation. | Shows "Insufficient permissions". Doctor cannot open clinical records. Ref: P10-03. | Medium |

## 2. Screens checked

- Day schedule, therapy cases, therapy dashboard, case detail, doctor queue, doctor workspace, patient profile, billing list, invoice detail, product billing, service billing, inventory items.
- No HTTP 500 error page or white screen seen.

## 3. Defects

No new defects. The dead ends above link to earlier defects.
