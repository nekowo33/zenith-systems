import { useEffect, useState } from 'react';
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom';
import { useStore } from '../store.jsx';
import { Icon, Photo } from '../ui.jsx';
import { fmt, orderNo, timeOf, dateOf, STATUS, REGIONS } from '../lib.js';

const FLOW = ['pending', 'paid', 'shipped', 'delivered'];

// The tracking timeline is built from the order_status_history table (GET /api/orders/:id).
export function Timeline({ o }) {
  const at = s => o.history.find(h => h.status === s);
  if (o.status === 'cancelled') return (<div className="tl cancelled">{o.history.map((h, i) => <div key={i} className={'tl-step done' + (h.status === 'cancelled' ? ' x' : '')}>
    <span className="dot"><Icon n={h.status === 'cancelled' ? 'x' : 'check'} s={14} /></span><div><b>{STATUS[h.status]}</b><span className="m small">{timeOf(h.at)}</span><span className="small">{h.note}</span></div></div>)}</div>);
  const idx = FLOW.indexOf(o.status);
  return (<div className="tl">{FLOW.map((s, i) => { const h = at(s); return (
    <div key={s} className={'tl-step' + (i <= idx ? ' done' : '') + (i === idx ? ' now' : '')}>
      <span className="dot">{i <= idx ? <Icon n="check" s={14} /> : i + 1}</span>
      <div><b>{STATUS[s]}</b>{h ? <><span className="m small">{timeOf(h.at)}</span><span className="small">{h.note}</span></> : <span className="m small">Waiting</span>}</div>
    </div>); })}</div>);
}

export default function Order() {
  const { id } = useParams(), [sp] = useSearchParams(), { call, user } = useStore();
  const [o, setO] = useState(null), [err, setErr] = useState('');
  const num = +String(id).replace(/\D/g, '');
  useEffect(() => { if (user && num) call('/orders/' + num).then(d => setO(d.order)).catch(e => setErr(e.message)); }, [num, user]); // eslint-disable-line
  if (!user) return <Navigate to={`/login?next=/order/${id}`} replace />;
  if (err) return <div className="w center-page"><div className="card big-msg"><h1>Order not found</h1><p className="m">{err}</p><Link className="btn" to="/profile">My orders</Link></div></div>;
  if (!o) return <div className="w" style={{ padding: 32 }}><div className="sk" style={{ height: 300 }} /></div>;
  const reg = REGIONS.find(r => r.name === o.region);
  const fresh = sp.get('new');

  return (<div className="w" style={{ maxWidth: 900, padding: '28px 24px' }}>
    {fresh && <div className="card success"><div className="big-ic ok"><Icon n="check" s={34} /></div>
      <div><h1>Thank you, {o.shipping.name.split(' ')[0]}! Your order is placed.</h1>
        <p className="m">Order <b>{orderNo(o.id)}</b> is saved. We'll confirm your {o.paymentMethod} payment and start packing. You can follow every step on this page.</p></div></div>}
    <div className="row between head-row"><div><p className="crumb" style={{ margin: 0 }}><Link to="/profile">My orders</Link> / {orderNo(o.id)}</p>
      <h1 className="pg-title">Order {orderNo(o.id)}</h1><span className="m small">Placed {dateOf(o.createdAt)}</span></div>
      <span className={'status-chip ' + o.status}>{STATUS[o.status]}</span></div>
    <div className="two">
      <div className="card"><h3>Tracking</h3><Timeline o={o} />
        {o.status !== 'delivered' && o.status !== 'cancelled' && reg && <p className="note small"><Icon n="truck" s={14} /> Ships from our {o.branch}. Usual delivery time to {o.region}: {reg.days} business days.</p>}</div>
      <div className="card">
        <h3>Items</h3>
        {o.items.map(i => <div key={i.id} className="oline"><Photo l={i.laptop} h={48} className="clear tiny-ph" /><Link className="grow small" to={`/product/${i.laptop.id}`}>{i.laptop.brand} {i.laptop.model} ×{i.quantity}</Link><span className="small">{fmt(i.quantity * i.unitPricePhp)}</span></div>)}
        <hr />
        <p className="row between small"><span>Subtotal</span><span>{fmt(o.subtotalPhp)}</span></p>
        {o.discountPhp > 0 && <p className="row between small ok"><span>Promo {o.promoCode}</span><span>−{fmt(o.discountPhp)}</span></p>}
        <p className="row between small"><span>Delivery ({o.region})</span><span>{fmt(o.deliveryFeePhp)}</span></p>
        <p className="row between total"><b>Total</b><b>{fmt(o.totalPhp)}</b></p>
        <hr />
        <p className="small"><b>Payment:</b> {o.paymentMethod} {o.status === 'pending' ? <span className="low">(awaiting confirmation)</span> : o.status === 'cancelled' ? '' : <span className="ok">(confirmed)</span>}</p>
        <p className="small"><b>Deliver to:</b> {o.shipping.name} · {o.shipping.phone}<br /><span className="m">{o.shipping.address}</span></p>
      </div>
    </div>
    <p className="row"><Link className="btn" to="/browse">Continue shopping</Link><Link className="ghost" to="/profile">All my orders</Link></p>
  </div>);
}
