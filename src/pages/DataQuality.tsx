import { useSticky } from '../app/sticky';
import { Table } from '../ui/Table';

import { Link } from 'react-router-dom';
import { useData } from '../app/data';
import { rand, shortDate } from '../domain/format';
import { dataIssues, type DataIssue } from '../domain/measures';
import { PageHead } from '../ui/bits';

type Kind = DataIssue['issues'][number];
const KINDS: Kind[] = ['No forecast', 'No expected close date', 'No sales type', 'Late and not closed'];

/** Open deals that need fixing before the dashboards can be trusted (the hidden "Missing Data" page in Power BI). */
export function DataQuality() {
  const { opportunities, me, today } = useData();
  const [kind, setKind] = useSticky<Kind | null>('quality.kind', null);
  const [mine, setMine] = useSticky('quality.mine', false);
  const all = dataIssues(opportunities, today).filter((d) => !mine || d.opportunity.ownerId === me?.id);
  const list = kind ? all.filter((d) => d.issues.includes(kind)) : all;
  return (
    <>
      <PageHead title="Data quality" />
      <div className="filters"><label className="field" style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><input type="checkbox" checked={mine} onChange={(e) => setMine(e.target.checked)} />Only mine</label></div>
      <section className="tiles">
        {KINDS.map((k) => {
          const n = all.filter((d) => d.issues.includes(k)).length, on = kind === k;
          return (
            <button key={k} className="card tile" aria-pressed={on} onClick={() => setKind(on ? null : k)} style={{ textAlign: 'left', cursor: 'pointer', font: 'inherit', borderColor: on ? 'var(--blue)' : undefined, background: on ? 'var(--blue-soft)' : '#fff' }}>
              <span className="lbl" style={{ fontWeight: 600 }}>{k}</span><span className={`value ${n ? 'neg' : ''}`}>{n}</span><span className="lbl">open deals · click to filter</span>
            </button>
          );
        })}
      </section>
      <section className="card flush">
        <Table>
          <thead><tr><th>Opportunity</th><th>Owner</th><th className="num">Forecast</th><th>Expected close</th><th>What to fix</th></tr></thead>
          <tbody>
            {list.map(({ opportunity: o, issues }) => (
              <tr key={o.id}><td><Link to={`/opportunities?open=${o.id}`}>{o.name}</Link></td><td>{o.ownerName}</td><td className="num">{o.forecast ? rand(o.forecast) : '–'}</td><td>{shortDate(o.expectedCloseDate)}</td><td className="neg">{issues.join(', ')}</td></tr>
            ))}
          </tbody>
        </Table>
        {list.length === 0 && <p className="lbl" style={{ padding: '0 20px 16px' }}>Nothing to fix.</p>}
      </section>
    </>
  );
}
