import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { loadConfig } from './config';
import type { DataSource } from './data/DataSource';
import { SampleDataSource } from './data/sample/SampleDataSource';
import './ui/styles.css';

async function start() {
  const root = createRoot(document.getElementById('root')!);
  const config = await loadConfig();
  let source: DataSource;
  if (config.dataSource === 'dataverse') {
    // Loaded only when a live connection is configured, so the sample build never asks anyone to sign in.
    const [{ createAuth }, { DataverseClient }, { DataverseDataSource }] = await Promise.all([
      import('./auth'), import('./data/dataverse/client'), import('./data/dataverse/DataverseDataSource'),
    ]);
    const auth = await createAuth(config);
    source = new DataverseDataSource(new DataverseClient({ baseUrl: config.dataverseUrl, getToken: auth.getToken }), config.adminRoles);
  } else {
    source = new SampleDataSource();
  }
  root.render(<StrictMode><App source={source} /></StrictMode>);
}

start().catch((e) => {
  document.getElementById('root')!.textContent = `The CRM could not start: ${e instanceof Error ? e.message : String(e)}`;
});
