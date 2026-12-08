import { defineConfig } from 'vitest/config';

// Read-only checks against a real Dataverse environment.
// They run only when DATAVERSE_URL and DATAVERSE_TOKEN are set (see docs/testing.md).
export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['tests/dataverse/**/*.test.ts'],
    testTimeout: 60000,
  },
});
