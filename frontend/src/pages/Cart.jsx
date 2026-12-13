import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useStore } from '../store.jsx';
import { Photo, Avail } from '../ui.jsx';
import { fmt, PROMOS } from '../lib.js';

export default function Cart() {
  const { cart, find, setQty, promo, setPromo, user } = useStore(), go = useNavigate();
  const [code, setCode] = useState(promo), [msg, setMsg] = useState('');
  const items = cart.map(c => ({ ...c, l: find(c.id) })).filter(x => x.l);
  const sub = items.reduce((s, x) => s + x.q * x.l.pricePhp, 0), disc = Math.round(sub * (PROMOS[promo] || 0));
  const apply = () => { const c = code.trim().toUpperCase(); if (PROMOS[c]) { setPromo(c); setMsg('Promo applied.'); } else { setPromo(''); setMsg('That code is not valid.'); } };
  return (<div className="w" style={{ padding: '28px 24px' }}>
    <h1 style={{ fontSize: 34 }}>Your cart</h1>
    {!items.length ? <div className="card">Your cart is empty. <Link className="accent" to="/quiz">Find my laptop</Link></div> :
      <div className="two">
        <div>{items.map(({ l, q }) => (<div className="card row between" key={l.id} style={{ marginBottom: 12 }}>
          <div style={{ width: 110 }}><Photo l={l} h={70} /></div>
          <div style={{ flex: 1 }}><b>{l.brand} {l.model}</b><br /><Avail l={l} /></div>
          <b>{fmt(l.pricePhp)}</b>
          <span className="row"><button className="ghost sm" onClick={() => setQty(l.id, q - 1)} aria-label="Decrease">−</button>{q}
            <button className="ghost sm" onClick={() => setQty(l.id, q + 1)} aria-label="Increase">+</button></span>
          <button className="ghost sm" onClick={() => setQty(l.id, 0)}>Remove</button></div>))}</div>
        <div className="card">
          <h3>Order summary</h3>
          <p className="row between"><span>Subtotal</span><b>{fmt(sub)}</b></p>
          {disc > 0 && <p className="row between ok"><span>Promo {promo}</span><b>−{fmt(disc)}</b></p>}
          <p className="row between m"><span>Delivery</span><span>Calculated at checkout</span></p>
          <p className="row between" style={{ fontSize: 22 }}><b>Total</b><b>{fmt(sub - disc)}</b></p>
          <label>Promo code (try ZENITH5)<input value={code} onChange={e => setCode(e.target.value)} /></label>
          <p className="row"><button className="ghost sm" onClick={apply}>Apply</button><span className="small m">{msg}</span></p>
          <button className="btn" style={{ width: '100%' }} onClick={() => go(user ? '/checkout' : '/login?next=/checkout')}>
            {user ? 'Checkout' : 'Log in to checkout'}</button>
        </div></div>}
  </div>);
}
