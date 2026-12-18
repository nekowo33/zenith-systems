import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useStore } from '../store.jsx';
import { Photo, Avail, TrustRow, Icon } from '../ui.jsx';
import { fmt } from '../lib.js';

export default function Cart() {
  const { cart, find, setQty, promo, setPromo, applyPromo, user } = useStore(), go = useNavigate();
  const [code, setCode] = useState(promo?.code || ''), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false);
  const items = cart.map(c => ({ ...c, l: find(c.id) })).filter(x => x.l);
  const sub = items.reduce((s, x) => s + x.q * x.l.pricePhp, 0);
  const promoOk = promo && sub >= promo.minSpendPhp;
  const disc = promoOk ? Math.round(sub * promo.discountPercent / 100) : 0;
  const apply = async () => {
    if (!code.trim()) return;
    setBusy(true); setMsg('');
    try { const p = await applyPromo(code, sub); setMsg(`✓ ${p.description}`); }
    catch (e) { setPromo(null); setMsg(e.message); } finally { setBusy(false); }
  };
  if (!items.length) return (<div className="w center-page"><div className="card big-msg">
    <div className="big-ic"><Icon n="cart" s={40} /></div><h1>Your cart is empty</h1><p className="m">Not sure where to start? Our quiz finds your top 3 laptops in about a minute.</p>
    <p className="row center"><Link className="btn" to="/quiz">Find my laptop</Link><Link className="ghost" to="/browse">Browse laptops</Link></p></div></div>);

  return (<div className="w" style={{ padding: '28px 24px' }}>
    <h1 className="pg-title">Your cart <span className="m small">({items.reduce((s, x) => s + x.q, 0)} item{items.length > 1 || items[0].q > 1 ? 's' : ''})</span></h1>
    {!user && <p className="note small">You're shopping as a guest. Your cart is kept on this device and moves to your account when you log in.</p>}
    <div className="two">
      <div>{items.map(({ l, q }) => (<div className="card cart-row" key={l.id}>
        <Link to={`/product/${l.id}`} className="cimg"><Photo l={l} h={84} className="clear" /></Link>
        <div className="grow"><div className="m tiny up">{l.brand}</div><Link to={`/product/${l.id}`}><b>{l.model}</b></Link><div><Avail l={l} /></div>
          <button className="link small" onClick={() => setQty(l.id, 0)}>Remove</button></div>
        <div className="qty"><button onClick={() => setQty(l.id, q - 1)} aria-label="Decrease">−</button><span>{q}</span><button onClick={() => setQty(l.id, q + 1)} aria-label="Increase" disabled={q >= l.stockQty}>+</button></div>
        <b className="line-total">{fmt(l.pricePhp * q)}</b></div>))}
        <Link className="link small" to="/browse">← Continue shopping</Link></div>
      <div className="card sum">
        <h3>Order summary</h3>
        <p className="row between"><span>Subtotal</span><b>{fmt(sub)}</b></p>
        {disc > 0 && <p className="row between ok"><span>Promo {promo.code} (−{promo.discountPercent}%)</span><b>−{fmt(disc)}</b></p>}
        {promo && !promoOk && <p className="small low">{promo.code} needs a subtotal of {fmt(promo.minSpendPhp)}.</p>}
        <p className="row between m"><span>Delivery</span><span>From ₱150, at checkout</span></p>
        <hr />
        <p className="row between total"><b>Estimated total</b><b>{fmt(sub - disc)}</b></p>
        <label className="small">Promo code<div className="row nowrap"><input value={code} onChange={e => setCode(e.target.value.toUpperCase())} placeholder="e.g. PASKO10" onKeyDown={e => e.key === 'Enter' && apply()} />
          <button className="ghost sm" onClick={apply} disabled={busy}>{busy ? '…' : 'Apply'}</button></div></label>
        {msg && <p className={'small ' + (msg.startsWith('✓') ? 'ok' : 'out')}>{msg}</p>}
        <button className="btn full" onClick={() => go(user ? '/checkout' : '/login?next=/checkout')}>{user ? 'Proceed to checkout' : 'Log in to check out'}</button>
        <TrustRow compact />
      </div></div>
  </div>);
}
