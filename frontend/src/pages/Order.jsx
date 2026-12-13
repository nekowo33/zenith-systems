import { Link, useParams } from 'react-router-dom';
import { useStore } from '../store.jsx';
import { fmt } from '../lib.js';

export default function Order() {
  const { id } = useParams(), { orders, ordersReady } = useStore(), o = orders.find(x => x.id === id);
  if (!o) return <div className="w" style={{ padding: '32px 24px' }}><p>{ordersReady ? 'Order not found.' : 'Loading your order…'} <Link to="/">Home</Link></p></div>;
  return (<div className="w" style={{ maxWidth: 720, padding: '32px 24px' }}>
    <div className="card"><h1 style={{ fontSize: 32 }}>Order placed ✓</h1>
      <p>Thank you, {o.addr.name}! Your order number is <b>{o.id}</b> <span className="m small">({o.status})</span>.</p>
      <p className="m">It takes 4–5 business days to reach our {o.branch} from the warehouse, then it is delivered to you.</p>
      {o.addr.address && <p className="m small">Delivering to: {o.addr.address}</p>}
      {o.items.map(i => <p key={i.id} className="row between small" style={{ margin: '0 0 6px' }}><span>{i.model} ×{i.q}</span><span>{fmt(i.q * i.price)}</span></p>)}
      <p className="row between small" style={{ margin: '8px 0 6px' }}><span>Subtotal</span><span>{fmt(o.sub)}</span></p>
      {o.disc > 0 && <p className="row between small" style={{ margin: '0 0 6px' }}><span>Promo {o.promo}</span><span>−{fmt(o.disc)}</span></p>}
      <p className="row between small" style={{ margin: '0 0 6px' }}><span>Delivery</span><span>{fmt(o.fee)}</span></p>
      <p className="row between"><b>Total paid via {o.pay}</b><b>{fmt(o.total)}</b></p>
      <p className="row"><Link className="btn" to="/">Back to home</Link><Link className="ghost" to="/profile">View my orders</Link></p></div>
  </div>);
}
