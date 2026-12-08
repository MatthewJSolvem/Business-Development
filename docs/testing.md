# Testing

## Everyday tests

```bash
npm test
```

These run on every push (`.github/workflows/ci.yml`) and need no connection:

- **Measures** (`tests/unit/measures.test.ts`): each rule from the Power BI report, such as forecast by expected close
  month, actual by actual close month, achievement bands at 95% and 80%, win rates that count only Out-Sold as lost and
  leave Canceled out, overdue revenue before the 1st of the month, and close timing by days.
- **Rules** (`tests/unit/dates-groups-validation.test.ts`): company groups (Inzalo Pay, Assets, BI and PRM under Inzalo),
  the March financial year, and the required fields, including the proposal deadline for Tender, Client RFP and Direct RFP.
- **Dataverse mapping** (`tests/unit/mapping.test.ts`): fixtures in `tests/fixtures` are shaped like real Web API
  responses, with formatted-value annotations and paging links. The tests check choice codes, lookups, dates in South
  African time, unknown codes, and the body sent when saving.
- **Web API client** (`tests/unit/client.test.ts`): paging through `@odata.nextLink`, headers, retries after 429 and 503
  (service protection limits), error messages, and the WinOpportunity and LoseOpportunity calls.
- **Screens** (`tests/unit/ui.test.tsx`): menu, search, notifications, picking several months, the sales summary totals,
  logging a new opportunity, and that only the owner can edit or close.

## Checks to run once Dataverse is connected

`tests/dataverse` holds **read-only** checks. They never create, change or delete records. They are skipped unless
two environment variables are set:

```bash
export DATAVERSE_URL="https://<your-org>.crm4.dynamics.com"
export DATAVERSE_TOKEN="$(az account get-access-token --resource "$DATAVERSE_URL" --query accessToken -o tsv)"
npm run test:dataverse
```

Run them first against the sandbox, then once against production with a read-only account. They check:

1. Every column the app reads exists on opportunity, account, contact and appointment.
2. The choice values in `src/domain/choices.ts` match the live labels (sales type, company, rating, status reason).
3. A real user can sign in, live opportunities map without unknown company or sales type codes, and paging works.

A failure names the missing column or the code that differs, so the mapping can be fixed before anyone uses live data.
Never commit a token. The token expires after about an hour.
