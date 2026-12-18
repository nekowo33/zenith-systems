import { Link } from 'react-router-dom';
import { useStore } from '../store.jsx';
import { Avail, Photo, Stars, useLine } from '../ui.jsx';
import { fmt, storageLabel } from '../lib.js';

// [label, value, numeric score (or null), higher-is-better]
const ROWS = [
  ['Price', l => fmt(l.pricePhp), l => l.pricePhp, false],
  ['Rating', l => l.rating.count ? <Stars v={l.rating.average} count={l.rating.count} /> : 'No reviews', l => l.rating.average, true],
  ['Best for', l => useLine(l.useCases)],
  ['Processor', l => l.cpu],
  ['Graphics', l => l.gpu || 'Integrated'],
  ['Memory (RAM)', l => l.ramGb + 'GB', l => l.ramGb, true],
  ['Storage', l => storageLabel(l.storageGb), l => l.storageGb, true],
  ['Screen', l => l.display || 'Not listed'],
  ['Battery', l => l.batteryHours ? l.batteryHours + ' h' : 'Not listed', l => l.batteryHours, true],
  ['Weight', l => l.weightKg ? l.weightKg + ' kg' : 'Not listed', l => l.weightKg, false],
  ['Operating system', l => l.os],
];

export default function Compare() {
  const { cmp, find, toggleCmp, clearCmp, addToCart } = useStore();
  const L = cmp.map(find).filter(Boolean);
  const best = (score, hi) => { const v = L.map(score).filter(x => x != null); return v.length > 1 ? (hi ? Math.max(...v) : Math.min(...v)) : null; };
  return (<div className="w" style={{ padding: '28px 24px' }}>
    <div className="row between"><h1 className="pg-title">Compare laptops</h1>{L.length > 0 && <button className="ghost sm" onClick={clearCmp}>Clear comparison</button>}</div>
    {L.length < 2 ? <div className="card empty"><h3>Pick 2 or 3 laptops to compare</h3><p className="m">Tick <b>Compare</b> on any laptop card. You have {L.length} selected.</p><Link className="btn" to="/browse">Browse laptops</Link></div> : <>
      <div className="tbl-wrap"><table className="cmp-t"><thead><tr><th></th>{L.map(l => <th key={l.id}><Photo l={l} h={110} className="clear" /><Link to={`/product/${l.id}`}><b>{l.brand} {l.model}</b></Link>
        <div><button className="link small" onClick={() => toggleCmp(l.id)}>Remove</button></div></th>)}</tr></thead>
        <tbody>{ROWS.map(([label, val, score, hi]) => { const b = score && best(score, hi);
          return <tr key={label}><th>{label}</th>{L.map(l => <td key={l.id} className={b != null && score(l) === b ? 'best' : ''}>{val(l)}</td>)}</tr>; })}
          <tr><th>Availability</th>{L.map(l => <td key={l.id}><Avail l={l} /></td>)}</tr>
          <tr><th></th>{L.map(l => <td key={l.id}><button className="btn sm" disabled={!l.stockQty} onClick={() => addToCart(l.id)}>Add to cart</button></td>)}</tr></tbody></table></div>
      <p className="m small">Highlighted cells show the best value in each row, such as the lowest price or the most memory. Choose what fits you best.</p></>}
  </div>);
}
