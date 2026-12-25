import { useEffect, useState } from 'react';
import Sky from './Sky.jsx';
import { Ticker, Skyline, Landing, Board } from './Extras.jsx';
import Banner from './Banner.jsx';

export default function App() {
  const [session, setSession] = useState(() => JSON.parse(sessionStorage.getItem('bs') || 'null'));
  const [data, setData] = useState({ suppliers: [], components: [], incidents: [] });
  const [tab, setTab] = useState('Overview');
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [signup, setSignup] = useState(true);

  const logout = () => { sessionStorage.removeItem('bs'); setSession(null); setResult(null); setData({ suppliers: [], components: [], incidents: [] }); };
  async function api(path, method = 'GET', body) {
    setError('');
    try {
      const r = await fetch('/api/' + path, { method, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + session?.token }, body: body && JSON.stringify(body) });
      const json = await r.json();
      if (!r.ok) { if (r.status === 401 && session) logout(); throw new Error(json.error); }
      return json;
    } catch (e) { setError(e.message); }
  }
  const load = async () => { const d = await api('data'); if (d) setData(d); };
  useEffect(() => { if (session) load(); }, [session]);
  const values = e => { e.preventDefault(); return Object.fromEntries(new FormData(e.target)); };
  const add = path => async e => { const form = e.target; if (await api(path, 'POST', values(e))) { form.reset(); load(); } };
  const input = (name, label, type = 'text', required = true) => <label>{label}<input name={name} type={type} required={required} min={type === 'number' ? 0 : undefined} /></label>;
  const picker = <label>Supplier<select name="supplier" required>{data.suppliers.map(s => <option key={s._id} value={s._id}>{s.name}</option>)}</select></label>;

  if (!session) return <><Sky /><main className="gate">
    <div><h1 data-text="BLACKSKY">BLACKSKY</h1><p className="lead">When systems fail, keep operations moving.</p></div>
    <form className="panel" onSubmit={async e => { const s = await api(signup ? 'register' : 'login', 'POST', values(e)); if (s) { sessionStorage.setItem('bs', JSON.stringify(s)); setSession(s); } }}>
      <h2>{signup ? 'Create workspace' : 'Sign in'}</h2>
      {signup && input('orgName', 'Company')}{input('email', 'Email', 'email')}{input('password', 'Password', 'password')}
      <button>{signup ? 'Create workspace' : 'Sign in'}</button>
      <button type="button" className="link" onClick={() => setSignup(!signup)}>{signup ? 'I already have an account' : 'Create a new workspace'}</button>
      {error && <p role="alert">{error}</p>}
    </form></main><Landing /><footer>BLACKSKY prototype. Demo data is fictional.</footer></>;

  const open = data.incidents.filter(i => i.status === 'Open');
  return <><Sky /><header><b>BLACKSKY</b><nav>{['Overview', 'Suppliers', 'Components', 'Simulate', 'Incidents'].map(t => <button key={t} className={t === tab ? 'on' : ''} onClick={() => setTab(t)}>{t}</button>)}<button onClick={logout}>Sign out</button></nav></header>
  <Ticker />
  <main>
    <h2 className="title">{tab}</h2>
    <Banner tab={tab} />
    {error && <p role="alert">{error}</p>}
    {tab === 'Overview' && <>
      <div className={'status ' + (open.length ? 'bad' : '')}>{open.length ? `${open.length} active incident(s)` : 'No active incidents'}<small>{session.orgName}</small></div>
      <div className="grid">{[['Suppliers', data.suppliers.length], ['Components', data.components.length], ['Without alternate', data.components.filter(c => !c.alternate).length]].map(([k, v]) => <div className="panel stat" key={k}><strong>{v}</strong>{k}</div>)}</div>
      {!data.suppliers.length && <button onClick={async () => { await api('demo', 'POST'); load(); }}>Load fictional demo data</button>}
      <Board data={data} />
      <Skyline />
    </>}
    {tab === 'Suppliers' && <><form className="panel row" onSubmit={add('suppliers')}>{input('name', 'Name')}{input('reliability', 'Delivery reliability %', 'number')}{input('certExpiry', 'Certificate expiry', 'date', false)}<button>Add supplier</button></form>
      <div className="grid">{data.suppliers.map(s => <div className="panel" key={s._id}><h3>{s.name}</h3><p>{s.reliability}% reliable</p><p>{data.components.filter(c => c.supplier === s._id).length} dependent parts</p>{s.certExpiry && <p className={new Date(s.certExpiry) < new Date() ? 'Critical' : ''}>Certificate expires {s.certExpiry.slice(0, 10)}</p>}</div>)}</div></>}
    {tab === 'Components' && <><form className="panel row" onSubmit={add('components')}>{input('name', 'Part')}{input('project', 'Project')}{picker}{input('stock', 'Stock', 'number')}{input('monthlyUse', 'Monthly use', 'number')}{input('alternate', 'Alternate part', 'text', false)}{input('eol', 'End of life', 'date', false)}<button>Add component</button></form>
      <div className="grid">{data.components.map(c => <div className="panel" key={c._id}><h3>{c.name}</h3><p>{c.project}</p><p>{c.stock} in stock, {c.monthlyUse} used monthly</p><p>{c.alternate ? 'Alternate: ' + c.alternate : 'Single source'}</p>{c.eol && <p className={new Date(c.eol) - Date.now() < 31536e6 ? 'Critical' : ''}>End of life {c.eol.slice(0, 10)}</p>}</div>)}</div></>}
    {tab === 'Simulate' && <><form className="panel row" onSubmit={async e => { const r = await api('simulate', 'POST', values(e)); if (r) setResult(r); }}>{picker}<label>Outage in days<input name="days" type="number" min="1" max="730" defaultValue="60" /></label><button className="doom">Trigger supplier failure</button></form>
      {result && <section key={result.supplier + result.days} className="blast">
        <p>Hypothetical scenario. Estimates from recorded stock and usage.</p>
        <h3 className={result.level}>{result.level} risk: {result.supplier} offline for {result.days} days</h3>
        <p>{result.rows.length} parts and {result.projects.length} projects affected</p>
        {result.rows.map(r => <div className="bar" key={r.id}><span>{r.name} <em className={r.risk}>{r.risk}</em></span><i><u style={{ width: Math.min(100, (r.coverage ?? result.days) / result.days * 100) + '%' }} /></i><small>{r.coverage === null ? 'No usage recorded' : `${r.coverage} days covered, ${r.gap} days short`}</small></div>)}
        <ol>{result.actions.map(a => <li key={a}>{a}</li>)}</ol>
        <button onClick={async () => { if (await api('incidents', 'POST', { title: result.supplier + ' outage (simulated)', priority: result.level, actions: result.actions })) { await load(); setTab('Incidents'); } }}>Open recovery incident</button> <button onClick={() => print()}>Save report as PDF</button>
      </section>}</>}
    {tab === 'Incidents' && (data.incidents.length ? data.incidents.map(i => <div className="panel" key={i._id}><h3>{i.title}</h3><p className={i.priority}>{i.priority} priority, {i.status}</p>{i.tasks.map(t => <label className="task" key={t._id}><input type="checkbox" checked={t.done} onChange={async () => { await api(`incidents/${i._id}/tasks/${t._id}`, 'PATCH'); load(); }} />{t.title}</label>)}</div>) : <p>No incidents. Run a simulation to open one.</p>)}
    {tab !== 'Overview' && <Skyline />}
  </main><footer>BLACKSKY prototype. Demo data is fictional.</footer></>;
}
