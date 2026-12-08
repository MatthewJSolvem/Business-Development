# Turning on saving

The site saves to Dataverse only when the repository variable `DATA_SOURCE` is `dataverse`. Everything the app saves
is done as the signed-in person, so Dataverse security roles still decide what each person may create or change.

## Before switching

1. Administration › Connection check: nothing fails. "Date fields the app saves" and "Your permission to save" must pass.
2. Pick one test client and one test deal you own, so the checks below touch nothing anyone else is working on.

## Switch

Settings › Secrets and variables › Actions › Variables: set `DATA_SOURCE` to `dataverse`, then Actions › Deploy to
GitHub Pages › Run workflow. The read-only banner disappears. To undo, set it back to `readonly` and run the deploy again.

## First-day checks (about 15 minutes)

Do each in the app, then open the same record in Dynamics to confirm it.

| # | In the app | Expect in Dynamics |
|---|---|---|
| 1 | New opportunity for the test client: company, sales type Tender, forecast, expected close date, proposal deadline | Opportunity exists, owned by you; the same company, sales type, amount and dates (no day shift; the deadline shows 12:00) |
| 2 | Edit it: change the forecast and set status On Hold | Est. revenue and status updated |
| 3 | Log a visit against it with a follow-up next week (Log a visit or call) | A completed appointment regarding the deal, and a scheduled "Follow up" appointment at 09:00 that day |
| 4 | Log a call against the test client, no deal | A completed phone call regarding the account |
| 5 | Calendar › New activity for tomorrow 10:00–11:00 | A scheduled appointment at 10:00 SA time |
| 6 | Close the test deal as Lost: Canceled | Status Canceled; it is left out of the win rate |
| 7 | Open someone else's open deal | No Edit or Close buttons, unless you hold an ADMIN_ROLES role |
| 8 | Administration › Change log | Your changes from steps 1 to 6 are listed |

If any step does not match, set `DATA_SOURCE` back to `readonly` and report what you saw.
