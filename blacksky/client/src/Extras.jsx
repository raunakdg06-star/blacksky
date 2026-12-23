import { useEffect, useState } from 'react';

export function Ticker() {
  const [now, setNow] = useState(new Date());
  useEffect(() => { const id = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(id); }, []);
  return <div className="ticker"><span><i /> System online</span><span>{now.toLocaleDateString()} {now.toLocaleTimeString()}</span><span>Simulations are hypothetical</span></div>;
}

// Original artwork: a ruined skyline with a drone and satellite
export function Skyline() {
  const h = [90, 160, 60, 210, 120, 180, 75, 240, 100, 150, 55, 195, 130, 85, 170, 110];
  return <svg className="art" viewBox="0 0 960 300" role="img" aria-label="Drone and satellite over a dark city">
    <circle cx="730" cy="110" r="70" fill="#39ff14" opacity=".25" />
    {h.map((v, i) => <g key={i}><path d={`M${i * 60} 300V${300 - v}l18 14 14-20 22 16V300Z`} fill="#050a06" stroke="#39ff1455" />
      {[20, 45, 70].filter(y => y < v - 15).map(y => <rect key={y} x={i * 60 + 12 + (y % 20)} y={300 - v + y} width="6" height="8" fill="#ffb000" />)}</g>)}
    <g className="fly" stroke="#c8ff7a" strokeWidth="4" fill="#0b140c"><path d="M180 70h120l-40 22h-40ZM180 70l-25-14M300 70l25-14M130 56h50M300 56h50" /></g>
    <g className="fly" stroke="#c8ff7a" strokeWidth="3" fill="#0b140c" transform="translate(520 30)"><path d="M0 0h34v24H0zM44 3h22v18H44zM78 0h34v24H78zM34 12h44M55 21v18" /></g>
  </svg>;
}

export function Landing() {
  const cards = [['Map suppliers', 'See which parts and projects depend on each company you buy from.'], ['Run a what-if', 'Test a supplier failure and see how long your stock will last.'], ['Recover fast', 'Turn the result into a task list and tick off each step.']];
  return <section className="wrap"><Skyline /><h2>Prepare before it breaks</h2>
    <div className="grid">{cards.map(([t, d], n) => <div className="panel" key={t}><strong className="num">{n + 1}</strong><h3>{t}</h3><p>{d}</p></div>)}</div>
    <div className="panel"><h3>Example</h3><p>24 chips in stock and 40 used a month lasts 18 days. A 60-day outage leaves a 42-day gap.</p></div></section>;
}

export function Board({ data }) {
  const rows = data.components.map(c => ({ ...c, days: c.monthlyUse ? Math.floor(c.stock / c.monthlyUse * 30) : 0 }));
  return <div className="board">
    <div className="panel"><h3>Supplier radar</h3><div className="radar">{data.suppliers.slice(0, 8).map((s, i) => <b key={s._id} title={s.name} style={{ left: 50 + 34 * Math.cos(i * 2.4) + '%', top: 50 + 34 * Math.sin(i * 2.4) + '%' }} />)}</div><p>Decorative view: one dot per supplier.</p></div>
    <div className="panel"><h3>Stock cover in days</h3>{rows.length ? rows.map(c => <div className="bar" key={c._id}><span>{c.name}</span><i><u style={{ width: Math.min(100, c.days / 1.8) + '%' }} /></i><small>{c.monthlyUse ? c.days + ' days' : 'No usage recorded'}</small></div>) : <p>Add parts to see how long stock will last.</p>}</div>
    <div className="panel"><h3>Latest incidents</h3>{data.incidents.length ? data.incidents.slice(0, 5).map(i => <p key={i._id}>{i.title} <em>{i.status}</em></p>) : <p>None yet. Run a simulation to open one.</p>}</div>
  </div>;
}
