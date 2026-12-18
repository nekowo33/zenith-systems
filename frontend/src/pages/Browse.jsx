import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useStore } from '../store.jsx';
import { LaptopCard } from '../ui.jsx';
import { TYPE, USE, storageLabel } from '../lib.js';

const GROUPS = [
  ['Laptop type', l => TYPE[l.category]],
  ['Brand', l => l.brand],
  ['Graphics', l => (l.gpu || '').match(/RTX \d+/)?.[0] || 'Integrated'],
  ['Screen size', l => { const m = (l.display || '').match(/([\d.]+)\s*(?:-inch|")/); return m ? m[1] + '"' : 'Not listed'; }],
  ['Memory (RAM)', l => l.ramGb + 'GB'],
  ['Storage', l => storageLabel(l.storageGb)],
  ['Screen technology', l => /OLED/.test(l.display || '') ? 'OLED' : /Retina/.test(l.display || '') ? 'Retina' : /IPS/.test(l.display || '') ? 'IPS' : 'Standard'],
  ['Operating system', l => l.os.replace(/ (Home|Pro)$/, '')],
];
const SORTS = { featured: ['Featured', () => 0], price_asc: ['Price: low to high', (a, b) => a.pricePhp - b.pricePhp], price_desc: ['Price: high to low', (a, b) => b.pricePhp - a.pricePhp],
  rating: ['Customer rating', (a, b) => (b.rating.average || 0) - (a.rating.average || 0) || b.rating.count - a.rating.count], newest: ['Newest', (a, b) => (b.releaseYear || 0) - (a.releaseYear || 0)] };
const BYKEY = { brand: 'Brand', type: 'Laptop type' };

export default function Browse() {
  const { laptops } = useStore();
  const [sp, setSp] = useSearchParams();
  const q = sp.get('q') || '', use = sp.get('use') || '', sort = SORTS[sp.get('sort')] ? sp.get('sort') : 'featured';
  const preset = {}; Object.entries(BYKEY).forEach(([k, n]) => { if (sp.get(k)) preset[n] = [sp.get(k)]; });
  const [sel, setSel] = useState(preset), [pmin, setPmin] = useState(''), [pmax, setPmax] = useState(''), [stock, setStock] = useState(false), [open, setOpen] = useState(false);
  const groups = useMemo(() => GROUPS.map(([n, fn]) => [n, fn, [...new Set(laptops.map(fn))].sort((a, b) => parseFloat(a) - parseFloat(b) || a.localeCompare(b))]), [laptops]);
  const setParam = (k, v) => { const n = new URLSearchParams(sp); v ? n.set(k, v) : n.delete(k); setSp(n, { replace: true }); };
  const tog = (n, v) => setSel(s => ({ ...s, [n]: s[n]?.includes(v) ? s[n].filter(x => x !== v) : [...(s[n] || []), v] }));
  const clear = () => { setSel({}); setPmin(''); setPmax(''); setStock(false); setSp({}); };
  const list = laptops.filter(l =>
    (!q || `${l.brand} ${l.model} ${l.cpu} ${l.gpu || ''} ${TYPE[l.category]}`.toLowerCase().includes(q.toLowerCase())) &&
    (!use || l.useCases.includes(use)) &&
    groups.every(([n, fn]) => !sel[n]?.length || sel[n].includes(fn(l))) &&
    (!pmin || l.pricePhp >= +pmin) && (!pmax || l.pricePhp <= +pmax) && (!stock || l.stockQty > 0)
  ).sort((a, b) => SORTS[sort][1](a, b) || (b.stockQty > 0) - (a.stockQty > 0) || a.id - b.id);
  const chips = [...Object.entries(sel).flatMap(([n, vs]) => vs.map(v => [n, v])), ...(use ? [['use', USE[use]]] : []), ...(q ? [['q', `"${q}"`]] : [])];

  return (<div className="w">
    <p className="crumb"><Link to="/">Home</Link> / <span>Laptops</span>{use && <> / <span>For {USE[use]}</span></>}</p>
    <div className="row between head-row">
      <div><h1 className="pg-title">{use ? `Laptops for ${USE[use]}` : q ? `Results for "${q}"` : 'All laptops'}</h1>
        <p className="m small">{list.length} of {laptops.length} laptops · live stock from our database</p></div>
      <div className="row">
        <button className="ghost sm only-mobile" onClick={() => setOpen(!open)}>Filters</button>
        <select className="sort" value={sort} onChange={e => setParam('sort', e.target.value === 'featured' ? '' : e.target.value)} aria-label="Sort">
          {Object.entries(SORTS).map(([k, [t]]) => <option key={k} value={k}>Sort: {t}</option>)}</select>
      </div>
    </div>
    {chips.length > 0 && <div className="chips">{chips.map(([n, v]) => <button key={n + v} className="chip" onClick={() => n === 'use' ? setParam('use', '') : n === 'q' ? setParam('q', '') : tog(n, v)}>{v} ×</button>)}
      <button className="chip clear" onClick={clear}>Clear all</button></div>}
    <div className="side">
      <aside className={'card filters' + (open ? ' open' : '')}>
        <div className="row between"><h3>Filters</h3><button className="link small" onClick={clear}>Reset</button></div>
        <details open><summary>Price (₱)</summary>
          <div className="row nowrap"><input type="number" placeholder="Min" value={pmin} onChange={e => setPmin(e.target.value)} aria-label="Minimum price" />
            <span>–</span><input type="number" placeholder="Max" value={pmax} onChange={e => setPmax(e.target.value)} aria-label="Maximum price" /></div>
          <div className="row">{[[0, 30000, 'Under 30k'], [30000, 50000, '30–50k'], [50000, 80000, '50–80k'], [80000, '', '80k+']].map(([a, b, t]) =>
            <button key={t} className="chip" onClick={() => { setPmin(a || ''); setPmax(b); }}>{t}</button>)}</div></details>
        <details open><summary>Availability</summary><label><input type="checkbox" checked={stock} onChange={e => setStock(e.target.checked)} />In stock only</label></details>
        {groups.map(([n, fn, vals], i) => (
          <details key={n} open={i < 2}><summary>{n}</summary>
            {vals.map(v => <label key={v}><input type="checkbox" checked={!!sel[n]?.includes(v)} onChange={() => tog(n, v)} />{v}<span className="m tiny cnt">{laptops.filter(l => fn(l) === v).length}</span></label>)}
          </details>))}
      </aside>
      <section>
        {list.length ? <div className="grid">{list.map(l => <LaptopCard key={l.id} l={l} />)}</div>
          : <div className="card empty"><h3>No laptops match these filters</h3><p className="m">Try removing a filter, or let the quiz pick for you.</p>
            <p className="row center"><button className="ghost" onClick={clear}>Clear filters</button><Link className="btn" to="/quiz">Take the quiz</Link></p></div>}
      </section>
    </div>
  </div>);
}
