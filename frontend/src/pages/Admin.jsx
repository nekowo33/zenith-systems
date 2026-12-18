import { useCallback, useEffect, useState } from 'react';
import { Link, NavLink, Navigate, Route, Routes, useNavigate, useSearchParams } from 'react-router-dom';
import { useStore } from '../store.jsx';
import { Icon } from '../ui.jsx';
import { Timeline } from './Order.jsx';
import { fmt, orderNo, timeOf, dateOf, STATUS, TYPE } from '../lib.js';

// The same flow the server enforces (the server is the one that actually checks it)
const NEXT = { pending: ['paid', 'cancelled'], paid: ['shipped', 'cancelled'], shipped: ['delivered'], delivered: [], cancelled: [] };
const STATUSES = Object.keys(NEXT);
const LABEL = { paid: 'Confirm payment', shipped: 'Mark as shipped', delivered: 'Mark as delivered', cancelled: 'Cancel order' };
const cap = s => s[0].toUpperCase() + s.slice(1);

export default function Admin() {
  const { user, logout, call, reloadLaptops, toast } = useStore(), go = useNavigate();
  const [pending, setPending] = useState(0);
  const isAdmin = user?.role === 'admin';
  const refreshBadge = useCallback(() => call('/admin/stats').then(s => setPending(s.byStatus.pending)).catch(() => {}), []); // eslint-disable-line
  useEffect(() => { if (isAdmin) refreshBadge(); }, [isAdmin]); // eslint-disable-line
  if (!user) return <Navigate to="/login?next=/admin" replace />;
  if (!isAdmin) return <div className="w center-page"><div className="card big-msg"><h1>Admins only</h1><p className="m">This area is for Zenith staff.</p><Link className="btn" to="/">Back to the store</Link></div></div>;
  const on = ({ isActive }) => isActive ? 'on' : '';
  const p = { call, toast, reloadLaptops, refreshBadge };
  return (<div className="adm">
    <aside>
      <Link to="/admin" className="admlogo"><img src={`${import.meta.env.BASE_URL}logo.png`} alt="" />ZENITH <span>ADMIN</span></Link>
      <NavLink to="/admin" end className={on}>Overview</NavLink>
      <NavLink to="/admin/orders" className={on}><span>Orders</span>{pending > 0 && <span className="badge">{pending}</span>}</NavLink>
      <NavLink to="/admin/inventory" className={on}>Inventory</NavLink>
      <NavLink to="/admin/promos" className={on}>Promo codes</NavLink>
      <a href="/api/docs" target="_blank" rel="noreferrer">API docs ↗</a>
      <div className="admfoot">
        <div className="small"><b>{user.name}</b><br /><span className="m">{user.email}</span></div>
        <Link className="ghost sm" to="/">← View store</Link>
        <button className="ghost sm" onClick={() => { logout(); go('/'); }}>Log out</button>
      </div>
    </aside>
    <section className="admc">
      <Routes>
        <Route index element={<Overview {...p} />} />
        <Route path="orders" element={<Orders {...p} />} />
        <Route path="inventory" element={<Inventory {...p} />} />
        <Route path="promos" element={<Promos {...p} />} />
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Routes>
    </section>
  </div>);
}

function Overview({ call, toast }) {
  const [s, setS] = useState(null);
  useEffect(() => { call('/admin/stats').then(setS).catch(e => toast(e.message, 'err')); }, []); // eslint-disable-line
  if (!s) return <div><h1>Overview</h1><div className="sk" style={{ height: 300 }} /></div>;
  const maxUnits = Math.max(1, ...s.topSellers.map(t => t.units)), maxReg = Math.max(1, ...s.byRegion.map(r => r.revenuePhp));
  return (<div>
    <h1>Overview</h1><p className="m" style={{ margin: '0 0 20px' }}>Live numbers from the Supabase database. Click a card for details.</p>
    <div className="kpis">
      <div className="card stat"><span className="m small">Revenue</span><div className="v">{fmt(s.revenuePhp)}</div><span className="m tiny">cancelled orders excluded</span></div>
      <Link to="/admin/orders" className="card stat"><span className="m small">Orders</span><div className="v">{s.orders}</div><span className="m tiny">avg. {fmt(s.averageOrderPhp)}</span></Link>
      <div className="card stat"><span className="m small">Customers</span><div className="v">{s.customers}</div><span className="m tiny">registered accounts</span></div>
      <Link to="/admin/inventory?stock=low" className="card stat"><span className="m small">Stock alerts</span><div className={'v ' + (s.lowStock + s.outOfStock ? 'low' : '')}>{s.lowStock + s.outOfStock}</div><span className="m tiny">{s.lowStock} low · {s.outOfStock} out of {s.activeLaptops}</span></Link>
    </div>
    <h3 className="sec3">Orders by status</h3>
    <div className="kpis k5">{STATUSES.map(k => <Link key={k} to={'/admin/orders?status=' + k} className="card stat"><span className={'status-chip ' + k}>{STATUS[k]}</span><div className="v">{s.byStatus[k]}</div></Link>)}</div>
    <div className="two eq">
      <div className="card"><h3>Top sellers</h3>{s.topSellers.length ? s.topSellers.map(t => <div key={t.id} className="hbar"><span className="small">{t.name}</span>
        <div className="meter thin"><i style={{ width: t.units / maxUnits * 100 + '%' }} /></div><span className="small m">{t.units} sold · {fmt(t.revenuePhp)}</span></div>) : <p className="m">No sales yet.</p>}</div>
      <div className="card"><h3>Revenue by region</h3>{s.byRegion.map(r => <div key={r.region} className="hbar"><span className="small">{r.region}</span>
        <div className="meter thin"><i style={{ width: r.revenuePhp / maxReg * 100 + '%' }} /></div><span className="small m">{r.orders} order{r.orders === 1 ? "" : "s"} · {fmt(r.revenuePhp)}</span></div>)}</div>
    </div>
  </div>);
}

function Orders({ call, toast, reloadLaptops, refreshBadge }) {
  const [sp, setSp] = useSearchParams(), [list, setList] = useState(null), [open, setOpen] = useState(null);
  const filter = STATUSES.includes(sp.get('status')) ? sp.get('status') : '';
  const load = useCallback(() => call('/admin/orders' + (filter ? '?status=' + filter : '')).then(d => setList(d.orders)).catch(e => toast(e.message, 'err')), [filter]); // eslint-disable-line
  useEffect(() => { setList(null); load(); }, [load]);
  const move = async (o, status) => {
    if (status === 'cancelled' && !window.confirm(`Cancel ${orderNo(o.id)}? The laptops go back into stock.`)) return;
    try { await call(`/admin/orders/${o.id}/status`, { method: 'PATCH', body: { status } }); toast(`${orderNo(o.id)}: ${STATUS[status]}`); await load(); refreshBadge(); if (status === 'cancelled') reloadLaptops(); }
    catch (e) { toast(e.message, 'err'); }
  };
  return (<div>
    <h1>Orders</h1><p className="m" style={{ margin: '0 0 14px' }}>Move each order forward as it gets paid, shipped and delivered. Every change is saved in the order's history.</p>
    <div className="tabs">{['', ...STATUSES].map(s => <button key={s || 'all'} className={filter === s ? 'on' : ''} onClick={() => setSp(s ? { status: s } : {})}>{s ? cap(s) : 'All'}</button>)}</div>
    {!list ? <div className="sk" style={{ height: 200 }} /> : list.length === 0 ? <div className="card empty"><p className="m">No {filter} orders right now.</p></div> : list.map(o => (
      <div key={o.id} className="card aorder">
        <div className="row between"><div><b>{orderNo(o.id)}</b> · {o.customer.name} <span className="m small">({o.customer.email})</span><div className="m tiny">{timeOf(o.createdAt)} · {o.paymentMethod}{o.promoCode ? ' · promo ' + o.promoCode : ''} · {o.region}</div></div>
          <span className={'status-chip ' + o.status}>{STATUS[o.status]}</span></div>
        <div className="small" style={{ margin: '8px 0' }}>{o.items.map(i => <div key={i.id}>{i.laptop.brand} {i.laptop.model} ×{i.quantity} · {fmt(i.unitPricePhp * i.quantity)}</div>)}</div>
        <div className="row between"><b>Total {fmt(o.totalPhp)}</b>
          <span className="row"><button className="link small" onClick={() => setOpen(open === o.id ? null : o.id)}>{open === o.id ? 'Hide' : 'Show'} details</button>
            {NEXT[o.status].map(s => <button key={s} className={s === 'cancelled' ? 'ghost sm' : 'btn sm'} onClick={() => move(o, s)}>{LABEL[s]}</button>)}
            {NEXT[o.status].length === 0 && <span className="m small">Complete</span>}</span></div>
        {open === o.id && <div className="two eq" style={{ marginTop: 12 }}><div><b className="small">History</b><Timeline o={o} /></div>
          <div className="small"><b>Deliver to</b><br />{o.shipping.name} · {o.shipping.phone}<br /><span className="m">{o.shipping.address}</span><br />via {o.branch}
            <p>Subtotal {fmt(o.subtotalPhp)} · discount {fmt(o.discountPhp)} · delivery {fmt(o.deliveryFeePhp)}</p></div></div>}
      </div>))}
  </div>);
}

const BLANK = { brand: '', model: '', category: 'everyday', pricePhp: '', stockQty: '10', cpu: '', gpu: '', ramGb: '16', storageGb: '512', display: '', batteryHours: '', weightKg: '', os: 'Windows 11 Home', releaseYear: '2026', summary: '', useCases: ['school'] };
const USES = ['school', 'office', 'creating', 'gaming', 'programming'];

function LaptopForm({ call, toast, onDone, onCancel }) {
  const [f, setF] = useState(BLANK), [busy, setBusy] = useState(false);
  const set = k => e => setF({ ...f, [k]: e.target.value });
  const num = v => v === '' ? null : Number(v);
  const save = async e => {
    e.preventDefault(); setBusy(true);
    const body = { ...f, pricePhp: num(f.pricePhp), stockQty: num(f.stockQty), ramGb: num(f.ramGb), storageGb: num(f.storageGb), batteryHours: num(f.batteryHours), weightKg: num(f.weightKg), releaseYear: num(f.releaseYear) };
    Object.keys(body).forEach(k => (body[k] === null || body[k] === '') && delete body[k]);
    try { const d = await call('/admin/laptops', { method: 'POST', body }); toast(`${d.laptop.brand} ${d.laptop.model} added to the catalog`); onDone(); }
    catch (e2) { toast(e2.message, 'err'); } finally { setBusy(false); }
  };
  const F = (k, label, type = 'text', extra = {}) => <label className="fld"><span>{label}</span><input type={type} value={f[k]} onChange={set(k)} {...extra} /></label>;
  return (<form className="card lform" onSubmit={save}>
    <div className="row between"><h3>Add a laptop</h3><button type="button" className="link small" onClick={onCancel}>Close</button></div>
    <div className="frow" style={{ gridTemplateColumns: '1fr 2fr 1fr' }}>{F('brand', 'Brand *')}{F('model', 'Model *')}
      <label className="fld"><span>Category *</span><select value={f.category} onChange={set('category')}>{Object.entries(TYPE).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label></div>
    <div className="frow" style={{ gridTemplateColumns: 'repeat(4,1fr)' }}>{F('pricePhp', 'Price (₱) *', 'number', { min: 1 })}{F('stockQty', 'Stock *', 'number', { min: 0 })}{F('ramGb', 'RAM (GB) *', 'number')}{F('storageGb', 'Storage (GB) *', 'number')}</div>
    <div className="frow" style={{ gridTemplateColumns: '1fr 1fr 1fr' }}>{F('cpu', 'Processor *')}{F('gpu', 'Graphics')}{F('os', 'Operating system *')}</div>
    <div className="frow" style={{ gridTemplateColumns: '2fr 1fr 1fr 1fr' }}>{F('display', 'Display')}{F('batteryHours', 'Battery (h)', 'number', { step: 0.5 })}{F('weightKg', 'Weight (kg)', 'number', { step: 0.01 })}{F('releaseYear', 'Year', 'number')}</div>
    <label className="fld"><span>Summary (plain words)</span><textarea rows="2" value={f.summary} onChange={set('summary')} /></label>
    <div className="fld"><span>Good for *</span><div className="row">{USES.map(u => <label key={u} className="small"><input type="checkbox" checked={f.useCases.includes(u)} onChange={() => setF({ ...f, useCases: f.useCases.includes(u) ? f.useCases.filter(x => x !== u) : [...f.useCases, u] })} />{u}</label>)}</div></div>
    <p className="m tiny">Photo: place a PNG named after the slug (brand-model) in frontend/public/images/laptops/. Without one, the store shows a placeholder.</p>
    <button className="btn sm" disabled={busy}>{busy ? 'Saving…' : 'Add to catalog'}</button>
  </form>);
}

function Inventory({ call, toast, reloadLaptops }) {
  const [sp, setSp] = useSearchParams(), [rows, setRows] = useState(null), [q, setQ] = useState(''), [adding, setAdding] = useState(false);
  const lowOnly = sp.get('stock') === 'low';
  const load = useCallback(() => call('/admin/laptops').then(d => setRows(d.laptops)).catch(e => toast(e.message, 'err')), []); // eslint-disable-line
  useEffect(() => { load(); }, [load]);
  const changed = () => { load(); reloadLaptops(); };
  const shown = (rows || []).filter(l => (!lowOnly || (l.isActive && l.stockQty <= 5)) && (l.brand + ' ' + l.model).toLowerCase().includes(q.trim().toLowerCase()));
  return (<div>
    <div className="row between"><h1>Inventory</h1>{!adding && <button className="btn sm" onClick={() => setAdding(true)}>+ Add laptop</button>}</div>
    <p className="m" style={{ margin: '0 0 14px' }}>Edit a price or stock number and press Save. Untick "Shown" to hide a laptop. Laptops that were never ordered can be deleted.</p>
    {adding && <LaptopForm call={call} toast={toast} onCancel={() => setAdding(false)} onDone={() => { setAdding(false); changed(); }} />}
    <div className="row" style={{ marginBottom: 12 }}>
      <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search by brand or model" aria-label="Search inventory" style={{ maxWidth: 320, margin: 0 }} />
      <label className="small"><input type="checkbox" checked={lowOnly} onChange={e => setSp(e.target.checked ? { stock: 'low' } : {})} />Low or out of stock only</label>
      <span className="m small right">{shown.length} of {rows?.length || 0} laptops</span>
    </div>
    {!rows ? <div className="sk" style={{ height: 300 }} /> : <div className="tbl-wrap"><table className="inv">
      <thead><tr><th>Laptop</th><th>Price (₱)</th><th>Stock</th><th>Sold</th><th>Shown</th><th></th></tr></thead>
      <tbody>{shown.map(l => <Row key={l.id + '-' + l.pricePhp + '-' + l.stockQty + '-' + l.isActive} l={l} call={call} toast={toast} onSaved={changed} />)}
        {shown.length === 0 && <tr><td colSpan="6" className="m">No laptops match.</td></tr>}</tbody>
    </table></div>}
  </div>);
}

function Row({ l, call, toast, onSaved }) {
  const [price, setPrice] = useState(String(l.pricePhp)), [stock, setStock] = useState(String(l.stockQty)), [active, setActive] = useState(l.isActive), [busy, setBusy] = useState(false);
  const changed = +price !== l.pricePhp || +stock !== l.stockQty || active !== l.isActive;
  const save = async () => {
    setBusy(true);
    try { await call('/admin/laptops/' + l.id, { method: 'PATCH', body: { pricePhp: +price, stockQty: +stock, isActive: active } }); toast(`${l.model} saved`); onSaved(); }
    catch (e) { toast(l.model + ': ' + e.message, 'err'); setBusy(false); }
  };
  const del = async () => {
    if (!window.confirm(`Delete ${l.brand} ${l.model} from the catalog? This cannot be undone.`)) return;
    try { await call('/admin/laptops/' + l.id, { method: 'DELETE' }); toast(`${l.model} deleted`); onSaved(); } catch (e) { toast(e.message, 'err'); }
  };
  const cell = { margin: 0, width: 110 };
  return (<tr className={!l.isActive ? 'dim' : ''}>
    <td><b>{l.brand}</b> {l.model}<div className="m tiny">{TYPE[l.category]}{!l.isActive ? ' · hidden from store' : ''}{l.rating.count ? ` · ★ ${l.rating.average}` : ''}</div></td>
    <td><input type="number" min="1" value={price} onChange={e => setPrice(e.target.value)} style={cell} aria-label="Price" /></td>
    <td><input type="number" min="0" value={stock} onChange={e => setStock(e.target.value)} style={{ ...cell, width: 80 }} aria-label="Stock" /><div className={'tiny ' + (l.stockQty === 0 ? 'out' : l.stockQty <= 5 ? 'low' : 'm')}>{l.stockQty === 0 ? 'Out of stock' : l.stockQty <= 5 ? 'Low stock' : ''}</div></td>
    <td className="small">{l.unitsSold}</td>
    <td><input type="checkbox" checked={active} onChange={e => setActive(e.target.checked)} aria-label="Shown in store" /></td>
    <td><div className="row nowrap"><button className="btn sm" disabled={!changed || busy} onClick={save}>{busy ? "Saving…" : "Save"}</button>
      <button className="ghost sm" onClick={del} disabled={l.unitsSold > 0} title={l.unitsSold > 0 ? "Has orders: hide it instead" : "Delete"}>Delete</button></div></td>
  </tr>);
}

function Promos({ call, toast }) {
  const [rows, setRows] = useState(null), [f, setF] = useState({ code: '', description: '', discountPercent: '10', minSpendPhp: '0', expiresAt: '' });
  const load = useCallback(() => call('/admin/promos').then(d => setRows(d.promos)).catch(e => toast(e.message, 'err')), []); // eslint-disable-line
  useEffect(() => { load(); }, [load]);
  const set = k => e => setF({ ...f, [k]: e.target.value });
  const create = async e => {
    e.preventDefault();
    try { await call('/admin/promos', { method: 'POST', body: { code: f.code, description: f.description, discountPercent: +f.discountPercent, minSpendPhp: +f.minSpendPhp || 0, expiresAt: f.expiresAt || null } });
      toast(`${f.code.toUpperCase()} created`); setF({ ...f, code: '', description: '' }); load(); } catch (e2) { toast(e2.message, 'err'); }
  };
  const toggle = async p => { try { await call('/admin/promos/' + p.code, { method: 'PATCH', body: { isActive: !p.isActive } }); load(); } catch (e) { toast(e.message, 'err'); } };
  const expired = p => p.expiresAt && new Date(p.expiresAt) < new Date();
  return (<div>
    <h1>Promo codes</h1><p className="m" style={{ margin: '0 0 14px' }}>Codes live in the promo_codes table. The server checks them at checkout, so a disabled or expired code can never be used.</p>
    <div className="tbl-wrap"><table><thead><tr><th>Code</th><th>Discount</th><th>Min. spend</th><th>Expires</th><th>Used</th><th>Status</th><th></th></tr></thead>
      <tbody>{(rows || []).map(p => <tr key={p.code} className={!p.isActive || expired(p) ? 'dim' : ''}><td><b>{p.code}</b><div className="m tiny">{p.description}</div></td><td>{p.discountPercent}%</td><td>{fmt(p.minSpendPhp)}</td>
        <td className="small">{p.expiresAt ? dateOf(p.expiresAt) : 'Never'}</td><td>{p.timesUsed}×</td>
        <td>{expired(p) ? <span className="status-chip cancelled">Expired</span> : p.isActive ? <span className="status-chip delivered">Active</span> : <span className="status-chip pending">Off</span>}</td>
        <td><button className="ghost sm" onClick={() => toggle(p)}>{p.isActive ? 'Turn off' : 'Turn on'}</button></td></tr>)}</tbody></table></div>
    <form className="card lform" onSubmit={create} style={{ marginTop: 18 }}><h3><Icon n="spark" s={16} /> New promo code</h3>
      <div className="frow" style={{ gridTemplateColumns: '1fr 2fr 1fr 1fr 1fr' }}>
        <label className="fld"><span>Code</span><input value={f.code} onChange={set('code')} placeholder="NEWYEAR12" /></label>
        <label className="fld"><span>Description</span><input value={f.description} onChange={set('description')} placeholder="New Year: 12% off" /></label>
        <label className="fld"><span>Discount %</span><input type="number" min="1" max="90" value={f.discountPercent} onChange={set('discountPercent')} /></label>
        <label className="fld"><span>Min. spend ₱</span><input type="number" min="0" value={f.minSpendPhp} onChange={set('minSpendPhp')} /></label>
        <label className="fld"><span>Expires</span><input type="date" value={f.expiresAt} onChange={set('expiresAt')} /></label></div>
      <button className="btn sm">Create code</button></form>
  </div>);
}
