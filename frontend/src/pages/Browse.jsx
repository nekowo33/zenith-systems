import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useStore } from '../store.jsx';
import { LaptopCard } from '../ui.jsx';
import { TYPE, USE, storageLabel } from '../lib.js';

const GROUPS = [
  ['Laptop type', l => TYPE[l.category]],
  ['Brand', l => l.brand],
  ['GPU', l => (l.gpu || '').match(/RTX \d+/)?.[0] || 'Integrated'],
  ['Processor', l => l.cpu],
  ['Screen size', l => { const m = (l.display || '').match(/([\d.]+)\s*(?:-inch|")/); return m ? m[1] + '"' : 'Not listed'; }],
  ['On-board RAM', l => l.ramGb + 'GB'],
  ['HDD/SSD storage', l => storageLabel(l.storageGb)],
  ['Screen technology', l => /OLED/.test(l.display || '') ? 'OLED' : /Retina/.test(l.display || '') ? 'Retina' : /IPS/.test(l.display || '') ? 'IPS' : 'Standard'],
];

export default function Browse() {
  const { laptops } = useStore();
  const [sp, setSp] = useSearchParams();
  const q = sp.get('q') || '', use = sp.get('use') || '';
  const [sel, setSel] = useState({}), [pmin, setPmin] = useState(''), [pmax, setPmax] = useState(''), [stock, setStock] = useState(false), [sort, setSort] = useState('asc');
  const groups = useMemo(() => GROUPS.map(([n, fn]) => [n, fn, [...new Set(laptops.map(fn))].sort()]), [laptops]);
  const tog = (n, v) => setSel(s => ({ ...s, [n]: s[n]?.includes(v) ? s[n].filter(x => x !== v) : [...(s[n] || []), v] }));
  const clear = () => { setSel({}); setPmin(''); setPmax(''); setStock(false); setSp({}); };
  const list = laptops.filter(l =>
    (!q || `${l.brand} ${l.model} ${l.cpu} ${l.gpu || ''} ${TYPE[l.category]}`.toLowerCase().includes(q.toLowerCase())) &&
    (!use || l.useCases.includes(use)) &&
    groups.every(([n, fn]) => !sel[n]?.length || sel[n].includes(fn(l))) &&
    (!pmin || l.pricePhp >= +pmin) && (!pmax || l.pricePhp <= +pmax) && (!stock || l.stockQty > 0)
  ).sort((a, b) => sort === 'asc' ? a.pricePhp - b.pricePhp : b.pricePhp - a.pricePhp);
  const prices = laptops.map(l => l.pricePhp);

  return (<div className="w side">
    <aside className="card filters" style={{ alignSelf: 'start' }}>
      <div className="row between"><h3>Filters</h3><button className="ghost sm" onClick={clear}>Clear all</button></div>
      {groups.map(([n, , vals], i) => (
        <details key={n} open={i < 2}><summary>{n}</summary>
          {vals.map(v => <label key={v}><input type="checkbox" checked={!!sel[n]?.includes(v)} onChange={() => tog(n, v)} />{v}</label>)}
        </details>))}
      <details open><summary>Price</summary>
        <div className="row"><input type="number" placeholder={Math.min(...prices)} value={pmin} onChange={e => setPmin(e.target.value)} aria-label="Minimum price" />
          <span>–</span><input type="number" placeholder={Math.max(...prices)} value={pmax} onChange={e => setPmax(e.target.value)} aria-label="Maximum price" /></div></details>
      <details open><summary>Availability</summary><label><input type="checkbox" checked={stock} onChange={e => setStock(e.target.checked)} />In stock only</label></details>
    </aside>
    <section>
      <h1 style={{ fontSize: 32 }}>Browse laptops</h1>
      <div className="row">
        <input style={{ flex: 1, margin: 0 }} placeholder="Search by brand, model, processor…" value={q} onChange={e => setSp(e.target.value ? { q: e.target.value } : {})} aria-label="Search" />
        <select style={{ width: 200, margin: 0 }} value={sort} onChange={e => setSort(e.target.value)} aria-label="Sort">
          <option value="asc">Price: low to high</option><option value="desc">Price: high to low</option></select>
      </div>
      <p className="m">{list.length} laptop{list.length === 1 ? '' : 's'}{use ? ` for ${USE[use]}` : ''}{q ? ` matching "${q}"` : ''}</p>
      {list.length ? <div className="grid">{list.map(l => <LaptopCard key={l.id} l={l} />)}</div>
        : <div className="card">No laptops match. Try clearing a filter.</div>}
    </section>
  </div>);
}
