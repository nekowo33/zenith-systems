import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useStore } from '../store.jsx';
import { Photo, LaptopCard, useLine, Stars, TrustRow, Icon, NotFound } from '../ui.jsx';
import { availOf, storageLabel, fmt, TYPE, dateOf, REGIONS } from '../lib.js';

function Meter({ label, v }) {
  return <div><div className="tiny row between"><span>{label}</span><span className="m">{Math.round(Math.max(8, Math.min(100, v)))}/100</span></div>
    <div className="meter thin"><i style={{ width: Math.max(8, Math.min(100, Math.round(v))) + '%' }} /></div></div>;
}

// Reviews come from GET /api/laptops/:id/reviews and are written with POST (one per customer, posting again edits it).
function Reviews({ l }) {
  const { user, call, reloadLaptops, toast } = useStore();
  const [data, setData] = useState(null), [rating, setRating] = useState(5), [title, setTitle] = useState(''), [text, setText] = useState(''), [busy, setBusy] = useState(false);
  const load = useCallback(() => call(`/laptops/${l.id}/reviews`).then(setData).catch(() => setData({ summary: { average: 0, count: 0, breakdown: {} }, reviews: [] })), [l.id]); // eslint-disable-line
  useEffect(() => { setData(null); load(); }, [load]);
  const submit = async e => {
    e.preventDefault(); setBusy(true);
    try { const r = await call(`/laptops/${l.id}/reviews`, { method: 'POST', body: { rating, title, body: text } });
      toast(r.created ? 'Thanks! Your review is posted.' : 'Your review was updated.'); setText(''); setTitle(''); load(); reloadLaptops(); }
    catch (e2) { toast(e2.message, 'err'); } finally { setBusy(false); }
  };
  if (!data) return <div className="sk" style={{ height: 120 }} />;
  const { summary: s, reviews } = data;
  return (<div className="rev-grid">
    <div>
      <div className="card rev-sum"><div className="big">{s.count ? s.average.toFixed(1) : '–'}</div><Stars v={s.average} s={20} /><div className="m small">{s.count} review{s.count === 1 ? '' : 's'}</div>
        {[5, 4, 3, 2, 1].map(n => <div key={n} className="rbar"><span>{n}★</span><div className="meter thin"><i style={{ width: (s.count ? (s.breakdown[n] || 0) / s.count * 100 : 0) + '%' }} /></div><span className="m">{s.breakdown[n] || 0}</span></div>)}</div>
      {user ? <form className="card" onSubmit={submit}>
        <b>Write a review</b>
        <div className="star-pick">{[1, 2, 3, 4, 5].map(n => <button type="button" key={n} className={n <= rating ? 'on' : ''} onClick={() => setRating(n)} aria-label={n + ' stars'}>★</button>)}</div>
        <input placeholder="Title (optional)" value={title} maxLength={100} onChange={e => setTitle(e.target.value)} />
        <textarea rows="3" placeholder="What did you like or dislike?" value={text} onChange={e => setText(e.target.value)} />
        <button className="btn sm" disabled={busy || text.trim().length < 3}>{busy ? 'Posting…' : 'Post review'}</button></form>
        : <div className="card"><Link className="accent" to={`/login?next=/product/${l.id}`}>Log in</Link> to write a review.</div>}
    </div>
    <div>{reviews.length ? reviews.map(r => <div className="card review" key={r.id}>
      <div className="row between"><Stars v={r.rating} /><span className="m tiny">{dateOf(r.createdAt)}</span></div>
      {r.title && <b>{r.title}</b>}<p>{r.body}</p>
      <span className="small"><b>{r.author}</b>{r.verified && <span className="ok"> · <Icon n="check" s={12} /> Verified buyer</span>}</span></div>)
      : <div className="card empty"><p className="m">No reviews yet. Be the first to share what you think!</p></div>}</div>
  </div>);
}

export default function Product() {
  const { id } = useParams(), go = useNavigate();
  const { find, laptops, addToCart, cmp, toggleCmp } = useStore();
  const [qty, setQty] = useState(1), [region, setRegion] = useState('Metro Manila'), [showBar, setShowBar] = useState(false);
  const l = find(id);
  useEffect(() => { setQty(1); }, [id]);
  useEffect(() => { const f = () => setShowBar(window.scrollY > 620); window.addEventListener('scroll', f); return () => window.removeEventListener('scroll', f); }, []);
  if (!l) return <NotFound />;

  const [stockText, stockCls] = l.stockQty === 0 ? ['Out of stock', 'out'] : [l.stockQty <= 5 ? `Only ${l.stockQty} left` : `In stock (${l.stockQty} available)`, availOf(l)[1]];
  const spec = [['Processor', l.cpu, 'The "brain" of the laptop.'], l.gpu && ['Graphics', l.gpu, /RTX/.test(l.gpu) ? 'A dedicated gaming graphics card.' : 'Built-in graphics, fine for everyday use.'],
    ['Memory (RAM)', l.ramGb + 'GB', l.ramGb >= 16 ? 'Plenty for multitasking and heavy apps.' : 'Good for school and everyday tasks.'], ['Storage', storageLabel(l.storageGb) + ' SSD', 'Room for your files, photos, and apps.'],
    l.display && ['Screen', l.display, 'Sharp and easy on the eyes.'], l.batteryHours && ['Battery', 'up to ' + l.batteryHours + ' hours', 'Manufacturer estimate.'],
    l.weightKg && ['Weight', l.weightKg + ' kg', l.weightKg < 1.5 ? 'Very easy to carry around.' : 'Best for desk and occasional carrying.'], ['Operating system', l.os, 'The software it runs.']].filter(Boolean);
  const sim = laptops.filter(x => x.id !== l.id && (x.category === l.category || x.useCases.some(u => l.useCases.includes(u))))
    .sort((a, b) => (b.stockQty > 0) - (a.stockQty > 0) || Math.abs(a.pricePhp - l.pricePhp) - Math.abs(b.pricePhp - l.pricePhp)).slice(0, 4);
  const reg = REGIONS.find(r => r.name === region);
  const buyNow = async () => { if (await addToCart(l.id, qty)) go('/cart'); };
  const monthly = Math.ceil(l.pricePhp / 12);

  return (<div className="w">
    <p className="crumb"><Link to="/">Home</Link> / <Link to="/browse">Laptops</Link> / <Link to={`/browse?brand=${l.brand}`}>{l.brand}</Link> / <span>{l.model.replace(/\s*\(.*\)/, '')}</span></p>
    <div className="pv">
      <div className="pv-img card"><Photo l={l} h={380} className="clear zoom" />
        <div className="row center small m">{TYPE[l.category]} · {l.releaseYear || 'Current'} model</div></div>
      <div>
        <div className="m tiny up">{l.brand}</div>
        <h1 className="pv-title">{l.model}</h1>
        <div className="row small">{l.rating.count ? <a href="#reviews" onClick={e => { e.preventDefault(); document.getElementById('reviews').scrollIntoView({ behavior: 'smooth' }); }}><Stars v={l.rating.average} count={l.rating.count} /></a> : <span className="m">No reviews yet</span>}
          <span className="m">· Great for {useLine(l.useCases)}</span></div>
        <div className="pv-price"><b>{fmt(l.pricePhp)}</b><span className="m small">or about {fmt(monthly)}/month for 12 months with select cards</span></div>
        <p className={stockCls} style={{ fontWeight: 600, margin: '0 0 12px' }}>● {stockText}</p>
        <div className="plain"><b>In plain words</b><p>{l.summary}</p></div>
        <div className="bars">
          {l.batteryHours && <Meter label="Battery life" v={l.batteryHours / 24 * 100} />}
          <Meter label="Performance" v={l.ramGb * 3 + (/RTX/.test(l.gpu || '') ? 45 : /Apple/.test(l.cpu) ? 40 : 20)} />
          {l.weightKg && <Meter label="Portability" v={(2.4 - l.weightKg) / 1.4 * 100} />}
        </div>
        <div className="buy">
          <div className="qty"><button onClick={() => setQty(Math.max(1, qty - 1))} aria-label="Decrease quantity">−</button><span>{qty}</span><button onClick={() => setQty(Math.min(l.stockQty || 1, qty + 1))} aria-label="Increase quantity">+</button></div>
          <button className="btn grow" disabled={l.stockQty === 0} onClick={() => addToCart(l.id, qty)}>Add to cart</button>
          <button className="ghost grow" disabled={l.stockQty === 0} onClick={buyNow}>Buy now</button>
        </div>
        <label className="small cmp"><input type="checkbox" checked={cmp.includes(l.id)} onChange={() => toggleCmp(l.id)} />Add to compare</label>
        <div className="deliv card">
          <div className="row"><Icon n="truck" /><b>Delivery to</b>
            <select value={region} onChange={e => setRegion(e.target.value)} aria-label="Delivery region">{REGIONS.map(r => <option key={r.name}>{r.name}</option>)}</select></div>
          <p className="small m">Ships from our {reg.branch} · arrives in {reg.days} business days · delivery fee {fmt(reg.fee)}</p>
        </div>
        <TrustRow compact />
      </div>
    </div>

    <h2 className="sec">Specs, explained</h2>
    <table className="specs card"><tbody>{spec.map(s => <tr key={s[0]}><th>{s[0]}</th><td><b>{s[1]}</b></td><td className="m">{s[2]}</td></tr>)}</tbody></table>
    <h2 className="sec" id="reviews">Customer reviews</h2>
    <Reviews l={l} />
    {sim.length > 0 && <><h2 className="sec">You might also like</h2><div className="grid g4">{sim.map(x => <LaptopCard key={x.id} l={x} />)}</div></>}

    <div className={'sticky-buy' + (showBar ? ' show' : '')}><div className="w row between">
      <div className="row nowrap"><Photo l={l} h={44} className="clear tiny-ph" /><div><b className="small">{l.brand} {l.model}</b><div className="small">{fmt(l.pricePhp)}</div></div></div>
      <button className="btn sm" disabled={l.stockQty === 0} onClick={() => addToCart(l.id, qty)}>{l.stockQty === 0 ? 'Sold out' : 'Add to cart'}</button>
    </div></div>
  </div>);
}
