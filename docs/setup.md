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
4. Enterprise application › Properties: **Assignment required** is left **off** for now (decided 2026-12-08), so no admin
   is needed: each person accepts a one-time consent prompt at first sign-in, and sees only what their own Dataverse
   security role allows. To limit sign-in to named people later, set it to Yes, assign them, and have an admin click
   **Grant admin consent** once (users cannot consent themselves to an app that requires assignment).

## 3. Repository variables (repository owner)

Settings › Secrets and variables › Actions › **Variables** (these are not secrets, but they stay out of the code):

| Variable | Value |
| --- | --- |
| `DATA_SOURCE` | Leave unset for sample data, `readonly` for live data with saving switched off, `dataverse` for live data |
| `TENANT_ID` | Directory (tenant) ID |
| `CLIENT_ID` | Application (client) ID of the registration |
| `DATAVERSE_URL` | Environment URL, for example `https://<org>.crm4.dynamics.com` |
| `ADMIN_ROLES` | Dataverse security roles whose holders are CRM admins, comma separated. Admins can edit and close anyone's opportunities. Only roles given to the user directly count, not roles that come through a team. |

Then, before setting `DATA_SOURCE`:

1. Open the site › Administration › **Connection check** › *Sign in and run checks*. It only reads: it confirms sign-in,
   your roles, the columns and choice values the app uses, the links for logging visits and calls, and auditing.
2. When nothing fails, set `DATA_SOURCE` to `readonly` and re-run the deploy. The site shows live data with every save refused.
3. Only when live data looks right, and writes have been agreed, set `DATA_SOURCE` to `dataverse`.

## 4. To confirm in Dataverse

- `estimatedvalue` and `actualvalue` are the forecast and actual amounts used by the Power BI report.
- `ownerid` is the BD manager.
- Which column holds a client's province and municipality level (the app reads `address1_stateorprovince` for now).
- The new contract table (below).
- Auditing: switch on auditing for the environment and for opportunities, accounts and contacts, and give admins a role
  that can read audit history. Administration > Change log reads it; until then it is empty on live data.

### Cold-calling table

The campaign lives in a custom table, **Cold Call Target** (one row per municipality), created in the `cra0c` solution
and loaded from the cold-calling workbook. The app reads it with the logical names in
`src/data/dataverse/coldCalling.ts` (`COLD_CALL`); if Power Apps named anything differently, change it there only.
Choice columns (Level, Call status, Response) are read by their labels, so option numbers don't matter.
Administration › Connection check reports whether the table and every column it needs exist.
BD managers need a security role with read and write on this table before they can see it.
