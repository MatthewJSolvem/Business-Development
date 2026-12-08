# Setup

The site runs on sample data until the steps below are done. Each step names who does it.

## 1. GitHub Pages (repository owner)

1. Settings › Pages › Build and deployment › Source: **GitHub Actions**.
2. Push to `main`. The "Deploy to GitHub Pages" workflow tests, builds and publishes the site.

## 2. App registration in Microsoft Entra (after the core screens are built)

Done by the platform owner, with admin consent from an Application Administrator.

1. New registration, **single tenant** (this organisation only).
2. Platform: **Single-page application**. Redirect URI: the Pages address, for example
   `https://<owner>.github.io/Business-Development/`. No client secret: the browser app must not hold one.
3. API permissions: **Dynamics CRM › user_impersonation** (delegated). Grant admin consent.
4. Enterprise application › Properties: **Assignment required = Yes**, then assign the BD managers, admins and viewers.
   Only assigned people can sign in.

## 3. Repository variables (repository owner)

Settings › Secrets and variables › Actions › **Variables** (these are not secrets, but they stay out of the code):

| Variable | Value |
| --- | --- |
| `DATA_SOURCE` | `dataverse` (leave unset to stay on sample data) |
| `TENANT_ID` | Directory (tenant) ID |
| `CLIENT_ID` | Application (client) ID of the registration |
| `DATAVERSE_URL` | Environment URL, for example `https://<org>.crm4.dynamics.com` |

Run the readiness checks in [testing.md](testing.md) against the sandbox **before** setting `DATA_SOURCE`.

## 4. To confirm in Dataverse

- `estimatedvalue` and `actualvalue` are the forecast and actual amounts used by the Power BI report.
- `ownerid` is the BD manager.
- Which column holds a client's province and municipality level (the app reads `address1_stateorprovince` for now).
- New columns for cold calling and the new contract table, to be listed here once agreed.
- The contract table: its name and columns, so `listContracts` in `src/data/dataverse/DataverseDataSource.ts` can read it.
  Until then the Contracts screen is empty on live data.
- Whether appointments are set "regarding" the account or the opportunity. The municipality page and "last contact"
  read appointments regarding the account.
