import { InteractionRequiredAuthError, PublicClientApplication, type AccountInfo } from '@azure/msal-browser';
import type { AppConfig } from './config';

/**
 * Microsoft sign-in with MSAL: a single-page app registration, no client secret.
 * The token is for Dataverse as the signed-in user, so their security roles apply.
 */
export async function createAuth(config: AppConfig) {
  const msal = new PublicClientApplication({
    auth: {
      clientId: config.clientId,
      authority: `https://login.microsoftonline.com/${config.tenantId}`,
      redirectUri: window.location.origin + import.meta.env.BASE_URL,
    },
    cache: { cacheLocation: 'sessionStorage' },
  });
  await msal.initialize();
  const result = await msal.handleRedirectPromise();
  let account: AccountInfo | null = result?.account ?? msal.getAllAccounts()[0] ?? null;
  const scopes = [`${config.dataverseUrl}/user_impersonation`];
  if (!account) {
    // select_account: people with more than one work account (e.g. Inzalo and Solvem or R-Data) choose which to use.
    await msal.loginRedirect({ scopes, redirectStartPage: window.location.href, prompt: 'select_account' });
    return new Promise<never>(() => {}); // the page is leaving for the sign-in screen
  }
  msal.setActiveAccount(account);
  return {
    account,
    async getToken(): Promise<string> {
      try {
        return (await msal.acquireTokenSilent({ scopes, account: account! })).accessToken;
      } catch (e) {
        if (e instanceof InteractionRequiredAuthError) {
          await msal.acquireTokenRedirect({ scopes, account: account! });
          return new Promise<never>(() => {});
        }
        throw e;
      }
    },
    signOut: () => msal.logoutRedirect({ account }),
  };
}
