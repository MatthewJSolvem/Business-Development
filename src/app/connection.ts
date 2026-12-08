import type { CheckResult } from '../data/dataverse/checks';

/** Runs the read-only Connection check. Set up in main.tsx when the app registration settings are present. */
export interface Connector {
  /** True once the person has signed in to Microsoft in this browser tab. */
  signedIn: boolean;
  /** Goes to the Microsoft sign-in page (and comes back here), unless already signed in. */
  signIn(): Promise<void>;
  run(): Promise<CheckResult[]>;
}

let current: Connector | null = null;
export const setConnector = (c: Connector | null) => { current = c; };
export const getConnector = () => current;
