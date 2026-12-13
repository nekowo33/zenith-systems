import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useStore } from '../store.jsx';
import { Photo, LaptopCard, useLine } from '../ui.jsx';
import { availOf, storageLabel } from '../lib.js';

const WARRANTY = '1-year manufacturer warranty. Keep your receipt, and contact our Help page for claims.';
const price2 = n => '₱' + n.toLocaleString('en-PH', { minimumFractionDigits: 2 });

function Meter({ label, v }) {
  return <div><div className="tiny">{label}</div><div className="meter thin"><i style={{ width: Math.max(8, Math.min(100, Math.round(v))) + '%' }} /></div></div>;
}

export default function Product() {
  const { id } = useParams(), go = useNavigate();
  const { find, laptops, addToCart, cmp, toggleCmp, reviews, addReview, user } = useStore();
  const [qty, setQty] = useState(1), [rating, setRating] = useState(5), [text, setText] = useState('');
  const l = find(id);
  if (!l) return <div className="w"><p>Laptop not found. <Link to="/browse">Browse laptops</Link></p></div>;

  const [stockText, stockCls] = l.stockQty === 0 ? ['Out of stock', 'out'] : [`In stock (${l.stockQty})`, availOf(l)[1]];
  const revs = reviews[l.id] || [], avg = revs.length ? (revs.reduce((s, r) => s + r.rating, 0) / revs.length).toFixed(1) : null;
  const spec = [['Memory (RAM)', l.ramGb + 'GB', 'How many things it can do at once.'], ['Storage', storageLabel(l.storageGb), 'Room for your files, photos, and apps.'],
    l.display && ['Screen', l.display, 'Sharp and easy on the eyes.'], l.weightKg && ['Weight', l.weightKg + 'kg', 'About as light as a small notebook stack.'],
    ['Processor', l.cpu, 'The "brain" of the laptop.'], l.gpu && ['Graphics', l.gpu, 'Matters most for games and video editing.'],
    l.batteryHours && ['Battery', 'up to ' + l.batteryHours + ' hours', 'Manufacturer estimate.'], ['Operating system', l.os, 'The software it runs.']].filter(Boolean);
  const sim = laptops.filter(x => x.id !== l.id && (x.category === l.category || x.useCases.some(u => l.useCases.includes(u))))
    .sort((a, b) => (b.stockQty > 0) - (a.stockQty > 0) || Math.abs(a.pricePhp - l.pricePhp) - Math.abs(b.pricePhp - l.pricePhp)).slice(0, 4);
  const submit = e => { e.preventDefault(); if (!text.trim()) return; addReview(l.id, { name: user.name, rating, text: text.trim(), date: new Date().toLocaleDateString('en-PH') }); setText(''); };
  const buyNow = () => { addToCart(l.id, qty); go('/checkout'); };

  return (<div className="w">
    <p className="crumb">Home &gt; {l.brand} &gt; {l.model.replace(/\s*\(.*\)/, '')}</p>
    <div className="pv">
      <Photo l={l} h={300} />
      <div>
        <h1 className="hb" style={{ fontSize: 36 }}>{l.model}</h1>
        <p className="m small" style={{ margin: '0 0 6px' }}>Great for: {useLine(l.useCases)}{avg && ` · ★ ${avg} (${revs.length})`}</p>
        <p className="row" style={{ margin: '0 0 8px' }}><b style={{ fontSize: 34 }}>{price2(l.pricePhp)}</b><span className={stockCls} style={{ fontWeight: 600 }}>• {stockText}</span></p>
        {!l.priceVerified && <p className="m small" style={{ margin: '0 0 8px' }}>Price is an estimate for this demo.</p>}
        <div className="plain"><b>In plain words:</b><p>{l.summary}</p></div>
        <div className="bars">
          {l.batteryHours && <Meter label="Battery" v={l.batteryHours / 24 * 100} />}
          <Meter label="Performance" v={l.ramGb * 4 + (/RTX/.test(l.gpu || '') ? 35 : 20)} />
          {l.weightKg && <Meter label="Portability" v={(2.4 - l.weightKg) / 1.4 * 100} />}
        </div>
        <div className="row" style={{ marginTop: 14 }}>
          <label className="small">Qty <input type="number" min="1" max={Math.max(1, l.stockQty)} value={qty} onChange={e => setQty(Math.max(1, +e.target.value || 1))} style={{ width: 64, margin: '0 0 0 6px' }} /></label>
          <button className="btn sm" disabled={l.stockQty === 0} onClick={() => addToCart(l.id, qty)}>Add to Cart</button>
          <button className="ghost sm" disabled={l.stockQty === 0} onClick={buyNow}>Buy Now</button>
          <label className="small"><input type="checkbox" checked={cmp.includes(l.id)} onChange={() => toggleCmp(l.id)} />Compare</label>
        </div>
      </div>
    </div>
    <h2 className="hb">Specs, explained</h2>
    <table className="specs"><tbody>{spec.map(s => <tr key={s[0]}><th>{s[0]}</th><td>{s[1]}</td><td className="m">{s[2]}</td></tr>)}</tbody></table>
    <h2 className="hb">Warranty</h2><div className="card">{WARRANTY}</div>
    <h2 className="hb">Reviews</h2>
    {user ? <form className="card" onSubmit={submit} style={{ marginBottom: 14 }}>
      <label>Your rating<select value={rating} onChange={e => setRating(+e.target.value)}>{[5, 4, 3, 2, 1].map(n => <option key={n} value={n}>{'★'.repeat(n)}</option>)}</select></label>
      <label>Your review<textarea rows="3" value={text} onChange={e => setText(e.target.value)} /></label>
      <button className="btn">Post review</button></form>
      : <div className="card" style={{ marginBottom: 14 }}><Link className="accent" to="/login">Log in</Link> to leave a review.</div>}
    {revs.length ? revs.map((r, i) => <div className="card" key={i} style={{ marginBottom: 10 }}><b>{r.name}</b> <span className="m small">{r.date}</span><div>{'★'.repeat(r.rating)}</div><p style={{ margin: 0 }}>{r.text}</p></div>)
      : <p className="m">No reviews yet. Be the first!</p>}
    <h2 className="hb">Similar laptops</h2>
    <div className="grid">{sim.map(x => <LaptopCard key={x.id} l={x} />)}</div>
  </div>);
}