# Business Development

A web CRM over Microsoft Dataverse for the group's business development team. It replaces day-to-day use of the
Dynamics screens and the Power BI sales report with one site: sales summary, opportunities, manager performance,
activity calendar, opportunity map, cold calling, contracts and renewals.

It is a static single-page app (React, TypeScript, Vite) hosted on GitHub Pages. People sign in with their Microsoft
work account, and the app reads and writes Dataverse as that person, so their Dataverse security roles and the record
history apply.

**This repository is public.** It holds no tenant details, secrets or real data. The sample data is made up
(municipality names are real; every person, amount and deal is fictional). Tenant settings are supplied at deploy time
from repository variables. See [docs/setup.md](docs/setup.md).

## Run it locally

```bash
npm install
npm run dev        # http://localhost:5173, on sample data
npm test           # unit and screen tests
npm run build      # production build in dist/
```

## How it fits together

| Folder | What is in it |
| --- | --- |
| `src/domain` | Business rules with no UI: company groups, Dataverse choice codes, the Power BI measures, required fields, dates (financial year starts in March) |
| `src/data` | One `DataSource` interface with two implementations: `sample` (in memory) and `dataverse` (Web API) |
| `src/data/dataverse` | Web API client (paging, retries, errors) and the mapping between Dataverse columns and the app |
| `src/app`, `src/ui`, `src/pages` | Shared state, layout and screens |
| `tests/unit` | Tests that run everywhere, on fixtures shaped like real Dataverse responses |
| `tests/dataverse` | Read-only checks against a real environment, skipped until one is configured |

## Status

Built: menu, search, notifications, phone layout (bottom bar, slide-out menu, "Log a visit or call" sheet), month picker (several months at once), My day, Sales summary, Trends, Manager
performance, Opportunities (list, details, close as won or lost), the New opportunity page with the required-field
rules, Overdue follow-ups, Closed opportunities, Data quality, Contracts and renewals, Accounts and contacts, and the
municipality page, Activity calendar, Opportunity map, Leads and cold calling, and Administration (change log, users
and roles). Still to come: the live Dataverse reads for contracts, cold calling and the change log
once those tables and columns are agreed.

See [docs/go-live.md](docs/go-live.md) for turning on saving, and [docs/testing.md](docs/testing.md) for the tests, including the checks to run once Dataverse is connected.
