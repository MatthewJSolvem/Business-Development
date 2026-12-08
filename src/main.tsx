import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { setConnector } from './app/connection';
import { canConnect, loadConfig, type AppConfig } from './config';
import type { DataSource } from './data/DataSource';
import { SampleDataSource } from './data/sample/SampleDataSource';
import './ui/styles.css';

const CHECK_FLAG = 'crm.connectionCheck';

/** Loaded only when needed, so the sample build never asks anyone to sign in. */
async function live(config: AppConfig) {
  const [{ createAuth }, { DataverseClient }, { DataverseDataSource }, { runChecks }] = await Promise.all([
    import('./auth'), import('./data/dataverse/client'), import('./data/dataverse/DataverseDataSource'), import('./data/dataverse/checks'),
  ]);
  const auth = await createAuth(config);
  const client = new DataverseClient({ baseUrl: config.dataverseUrl, getToken: auth.getToken });
  return { source: new DataverseDataSource(client, config.adminRoles), check: () => runChecks(client, config.adminRoles) };
}

async function start() {
  const root = createRoot(document.getElementById('root')!);
  const config = await loadConfig();
  let source: DataSource = new SampleDataSource();
  if (config.dataSource !== 'sample') {
    const l = await live(config);
    source = l.source;
    if (config.dataSource === 'readonly') {
      const { ReadOnlyDataSource } = await import('./data/ReadOnlyDataSource');
      source = new ReadOnlyDataSource(l.source);
    }
    setConnector({ signedIn: true, signIn: async () => {}, run: l.check });
  } else if (canConnect(config)) {
    // On sample data the Connection check signs in only when asked, and remembers that for this tab.
    let check: (() => ReturnType<Awaited<ReturnType<typeof live>>['check']>) | null = null;
    if (sessionStorage.getItem(CHECK_FLAG)) check = (await live(config)).check;
    setConnector({
      signedIn: !!check,
      signIn: async () => { sessionStorage.setItem(CHECK_FLAG, '1'); check = (await live(config)).check; },
      run: () => (check ? check() : Promise.reject(new Error('Sign in first.'))),
    });
  }
  root.render(<StrictMode><App source={source} /></StrictMode>);
}

start().catch((e) => {
  document.getElementById('root')!.textContent = `The CRM could not start: ${e instanceof Error ? e.message : String(e)}`;
});
