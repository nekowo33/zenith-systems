import { useCallback, useEffect, useState } from 'react';
import { Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useStore } from '../store.jsx';
import { fmt } from '../lib.js';

// The same flow the server enforces (the server is the one that actually checks it)
const NEXT = { pending: ['paid', 'cancelled'], paid: ['shipped', 'cancelled'], shipped: ['delivered'], delivered: [], cancelled: [] };
const STATUSES = Object.keys(NEXT);
const LABEL = { paid: 'Mark as paid', shipped: 'Mark as shipped', delivered: 'Mark as delivered', cancelled: 'Cancel order' };
const TONE = { pending: 'low', paid: 'ok', shipped: 'ok', delivered: 'ok', cancelled: 'out' };
const pad = n => 'ZS-' + String(n).padStart(5, '0');
const cap = s => s[0].toUpperCase() + s.slice(1);

export default function Admin() {
  const { user, logout, call, reloadLaptops } = useStore(), go = useNavigate(), { pathname } = useLocation();
  const [err, setErr] = useState(''), [pending, setPending] = useState(0);
  const isAdmin = user?.role === 'admin';
  useEffect(() => { setErr(''); }, [pathname]);
  useEffect(() => { if (isAdmin) call('/admin/stats').then(s => setPending(s.byStatus.pending)).catch(() => {}); }, [pathname, isAdmin]); // eslint-disable-line
  if (!user) return <Navigate to="/login?next=/admin" replace />;
  if (!isAdmin) return <div className="w" style={{ padding: '48px 24px' }}><h1 style={{ fontSize: 30 }}>Admins only</h1><p className="m">This area is for Zenith staff. <Link to="/">Back to the store</Link></p></div>;
  const on = ({ isActive }) => isActive ? 'on' : '';
  return (<div className="adm">
    <aside>
      <Link to="/admin" className="admlogo"><img src={`${import.meta.env.BASE_URL}logo.png`} alt="" />ZENITH <span>ADMIN</span></Link>
      <NavLink to="/admin" end className={on}>Overview</NavLink>
      <NavLink to="/admin/orders" className={on}><span>Orders</span>{pending > 0 && <span className="badge">{pending}</span>}</NavLink>
      <NavLink to="/admin/inventory" className={on}>Inventory</NavLink>
      <div className="admfoot">
        <div className="small"><b>{user.name}</b><br /><span className="m">{user.email}</span></div>
        <Link className="ghost sm" to="/">← View store</Link>
        <button className="ghost sm" onClick={() => { logout(); go('/'); }}>Log out</button>
      </div>
    </aside>
    <section className="admc">
      {err && <p className="out" role="alert">{err}</p>}
      <Routes>
        <Route index element={<Overview call={call} setErr={setErr} />} />
        <Route path="orders" element={<Orders call={call} setErr={setErr} reloadLaptops={reloadLaptops} />} />
        <Route path="inventory" element={<Inventory call={call} setErr={setErr} reloadLaptops={reloadLaptops} />} />
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Routes>
    </section>
  </div>);
}

function Overview({ call, setErr }) {
  const [s, setS] = useState(null);
  useEffect(() => { call('/admin/stats').then(setS).catch(e => setErr(e.message)); }, []); // eslint-disable-line
  return (<div>
    <h1>Overview</h1><p className="m" style={{ margin: '0 0 20px' }}>How the store is doing right now. Click a card to see the details.</p>
    {!s ? <p className="m">Loading…</p> : <>
      <div className="grid" style={{ marginBottom: 18 }}>
        <div className="card stat"><div className="m small">Orders</div><div className="v">{s.orders}</div></div>
        <div className="card stat"><div className="m small">Revenue (cancelled orders excluded)</div><div className="v">{fmt(s.revenuePhp)}</div></div>
        <div className="card stat"><div className="m small">Customers</div><div className="v">{s.customers}</div></div>
      </div>
      <h3 style={{ margin: '0 0 10px' }}>Orders by status</h3>
      <div className="grid" style={{ marginBottom: 18 }}>
        {STATUSES.map(k => <Link key={k} to={'/admin/orders?status=' + k} className="card stat"><div className="m small">{cap(k)}</div><div className={'v ' + (s.byStatus[k] > 0 ? TONE[k] : 'm')}>{s.byStatus[k]}</div></Link>)}
      </div>
      <h3 style={{ margin: '0 0 10px' }}>Stock</h3>
      <div className="grid">
        <Link to="/admin/inventory?stock=low" className="card stat"><div className="m small">Low stock (5 or fewer)</div><div className={'v ' + (s.lowStock ? 'low' : 'm')}>{s.lowStock}</div></Link>
        <Link to="/admin/inventory?stock=low" className="card stat"><div className="m small">Out of stock</div><div className={'v ' + (s.outOfStock ? 'out' : 'm')}>{s.outOfStock}</div></Link>
      </div></>}
  </div>);
}

function Orders({ call, setErr, reloadLaptops }) {
  const [sp, setSp] = useSearchParams(), [list, setList] = useState(null);
  const filter = STATUSES.includes(sp.get('status')) ? sp.get('status') : '';
  const load = useCallback(() => call('/admin/orders' + (filter ? '?status=' + filter : '')).then(d => setList(d.orders)).catch(e => setErr(e.message)), [filter]); // eslint-disable-line
  useEffect(() => { setList(null); load(); }, [load]);
  const move = async (o, status) => {
    if (status === 'cancelled' && !window.confirm(`Cancel ${pad(o.id)}? The laptops go back into stock.`)) return;
    setErr('');
    try { await call(`/admin/orders/${o.id}/status`, { method: 'PATCH', body: { status } }); await load(); if (status === 'cancelled') reloadLaptops(); }
    catch (e) { setErr(e.message); }
  };
  return (<div>
    <h1>Orders</h1><p className="m" style={{ margin: '0 0 14px' }}>Move each order forward as it gets paid, shipped and delivered.</p>
    <p className="row">{['', ...STATUSES].map(s => <button key={s || 'all'} className={'ghost sm ' + (filter === s ? 'on' : '')} onClick={() => setSp(s ? { status: s } : {})}>{s ? cap(s) : 'All'}</button>)}</p>
    {!list ? <p className="m">Loading…</p> : list.length === 0 ? <p className="m">No {filter} orders right now.</p> : list.map(o => (
      <div key={o.id} className="card" style={{ marginBottom: 12 }}>
        <div className="row between"><b>{pad(o.id)} · {o.customer.name} <span className="m small">({o.customer.email})</span></b>
          <b className={TONE[o.status]}>● {cap(o.status)}</b></div>
        <p className="m small" style={{ margin: '4px 0' }}>{new Date(o.createdAt).toLocaleString('en-PH')} · {o.paymentMethod || 'No payment recorded'}{o.promoCode ? ' · promo ' + o.promoCode : ''}</p>
        {o.items.map(i => <div key={i.id} className="small">{i.laptop.brand} {i.laptop.model} ×{i.quantity} · {fmt(i.unitPricePhp * i.quantity)}</div>)}
        <p className="small" style={{ margin: '6px 0' }}>Deliver to {o.shipping.name || 'Customer'}{o.shipping.phone ? ' · ' + o.shipping.phone : ''}<br />{o.shipping.address || 'No address recorded'}{o.branch ? ' (via ' + o.branch + ')' : ''}</p>
        <div className="row between"><b>Total {fmt(o.totalPhp)}</b>
          <span className="row">{NEXT[o.status].map(s => <button key={s} className={s === 'cancelled' ? 'ghost sm' : 'btn sm'} onClick={() => move(o, s)}>{LABEL[s]}</button>)}
            {NEXT[o.status].length === 0 && <span className="m small">No further changes</span>}</span></div>
      </div>))}
  </div>);
}

function Inventory({ call, setErr, reloadLaptops }) {
  const [sp, setSp] = useSearchParams(), [rows, setRows] = useState(null), [q, setQ] = useState('');
  const lowOnly = sp.get('stock') === 'low';
  const load = useCallback(() => call('/admin/laptops').then(d => setRows(d.laptops)).catch(e => setErr(e.message)), []); // eslint-disable-line
  useEffect(() => { load(); }, [load]);
  const shown = (rows || []).filter(l => (!lowOnly || (l.isActive && l.stockQty <= 5)) && (l.brand + ' ' + l.model).toLowerCase().includes(q.trim().toLowerCase()));
  return (<div>
    <h1>Inventory</h1><p className="m" style={{ margin: '0 0 14px' }}>Change a price or stock number, then press Save on that row. Untick "Shown" to hide a laptop from the store.</p>
    <div className="row" style={{ marginBottom: 12 }}>
      <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search by brand or model" aria-label="Search inventory" style={{ maxWidth: 320, margin: 0 }} />
      <label><input type="checkbox" checked={lowOnly} onChange={e => setSp(e.target.checked ? { stock: 'low' } : {})} />Low or out of stock only</label>
    </div>
    {!rows ? <p className="m">Loading…</p> : <div style={{ overflowX: 'auto' }}><table>
      <thead><tr><th>Laptop</th><th>Price (₱)</th><th>Stock</th><th>Shown</th><th></th></tr></thead>
      <tbody>{shown.map(l => <Row key={l.id + '-' + l.pricePhp + '-' + l.stockQty + '-' + l.isActive} l={l} call={call} setErr={setErr} onSaved={() => { load(); reloadLaptops(); }} />)}
        {shown.length === 0 && <tr><td colSpan="5" className="m">No laptops match.</td></tr>}</tbody>
    </table></div>}
  </div>);
}

function Row({ l, call, setErr, onSaved }) {
  const [price, setPrice] = useState(String(l.pricePhp)), [stock, setStock] = useState(String(l.stockQty)), [active, setActive] = useState(l.isActive), [busy, setBusy] = useState(false);
  const changed = +price !== l.pricePhp || +stock !== l.stockQty || active !== l.isActive;
  const save = async () => {
    setErr(''); setBusy(true);
    try { await call('/admin/laptops/' + l.id, { method: 'PATCH', body: { pricePhp: +price, stockQty: +stock, isActive: active } }); onSaved(); }
    catch (e) { setErr(l.brand + ' ' + l.model + ': ' + e.message); } finally { setBusy(false); }
  };
  const cell = { margin: 0, width: 110 };
  return (<tr>
    <td><b>{l.brand}</b> {l.model}<div className="m small">{l.category}{!l.isActive ? ' · hidden from store' : ''}</div></td>
    <td><input type="number" min="1" value={price} onChange={e => setPrice(e.target.value)} style={cell} aria-label="Price" /></td>
    <td><input type="number" min="0" value={stock} onChange={e => setStock(e.target.value)} style={{ ...cell, width: 80 }} aria-label="Stock" /><div className={'small ' + (l.stockQty === 0 ? 'out' : l.stockQty <= 5 ? 'low' : 'm')}>{l.stockQty === 0 ? 'Out of stock' : l.stockQty <= 5 ? 'Low stock' : ''}</div></td>
    <td><input type="checkbox" checked={active} onChange={e => setActive(e.target.checked)} aria-label="Shown in store" /></td>
    <td><button className="btn sm" disabled={!changed || busy} onClick={save}>{busy ? 'Saving…' : 'Save'}</button></td>
  </tr>);
}
