import '@testing-library/jest-dom/vitest';
import { afterEach } from 'vitest';
import { clearStickyFilters } from '../src/app/sticky';

// Each test starts with no remembered filters, as a fresh browser tab would.
afterEach(() => clearStickyFilters());
