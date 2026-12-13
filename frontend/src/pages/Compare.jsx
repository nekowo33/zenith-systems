import { Link } from 'react-router-dom';
import { useStore } from '../store.jsx';
import { Avail, useLine } from '../ui.jsx';
import { fmt, storageLabel } from '../lib.js';

// [label, value, numeric score (or null), higher-is-better]
const ROWS = [
  ['Price', l => fmt(l.pricePhp), l => l.pricePhp, false],
  ['Best for', l => useLine(l.useCases)],
  ['Memory (RAM)', l => l.ramGb + 'GB', l => l.ramGb, true],
  ['Storage', l => storageLabel(l.storageGb), l => l.storageGb, true],
  ['Processor', l => l.cpu],
  ['Screen', l => l.display || 'Not listed'],
  ['Battery', l => l.batteryHours ? l.batteryHours + ' h' : 'Not listed', l => l.batteryHours, true],
  ['Weight', l => l.weightKg ? l.weightKg + ' kg' : 'Not listed', l => l.weightKg, false],
];

export default function Compare() {
  const { cmp, find, toggleCmp, clearCmp } = useStore();
  const L = cmp.map(find).filter(Boolean);
  const best = (score, hi) => { const v = L.map(score).filter(x => x != null); return v.length > 1 ? (hi ? Math.max(...v) : Math.min(...v)) : null; };
  return (<div className="w" style={{ padding: '28px 24px' }}>
    <h1 style={{ fontSize: 34 }}>Compare laptops</h1>
    {L.length < 2 ? <div className="card">Pick 2 or 3 laptops with the Compare checkbox on <Link className="accent" to="/browse">Browse</Link>.</div> : <>
      <table><thead><tr><th></th>{L.map(l => <th key={l.id}>{l.brand} {l.model}<div><button className="ghost sm" onClick={() => toggleCmp(l.id)}>Remove</button></div></th>)}</tr></thead>
        <tbody>{ROWS.map(([label, val, score, hi]) => { const b = score && best(score, hi);
          return <tr key={label}><th>{label}</th>{L.map(l => <td key={l.id} className={b != null && score(l) === b ? 'best' : ''}>{val(l)}</td>)}</tr>; })}
          <tr><th>Availability</th>{L.map(l => <td key={l.id}><Avail l={l} /></td>)}</tr>
          <tr><th></th>{L.map(l => <td key={l.id}><Link className="btn sm" to={`/product/${l.id}`}>View</Link></td>)}</tr></tbody></table>
      <p className="m small">Highlighted cells are only suggestions, such as the lowest price or the most memory. Choose what fits you best.</p></>}
    {L.length > 0 && <button className="ghost" onClick={clearCmp}>Clear comparison</button>}
  </div>);
}
