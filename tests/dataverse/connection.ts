import { DataverseClient } from '../../src/data/dataverse/client';

// Read-only checks against a real Dataverse environment. Nothing here creates, changes or deletes data.
// Set DATAVERSE_URL and DATAVERSE_TOKEN to run them (docs/testing.md). Without them every test is skipped.

export const url = process.env.DATAVERSE_URL ?? '';
export const token = process.env.DATAVERSE_TOKEN ?? '';
export const enabled = !!(url && token);

export const client = new DataverseClient({ baseUrl: url || 'https://not-set.invalid', getToken: async () => token });

/** Lookups are read as _name_value; their logical name is the part in between. */
export const logicalName = (column: string) => column.replace(/^_(.*)_value$/, '$1');
