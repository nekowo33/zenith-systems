import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useStore } from '../store.jsx';
import { AddressForm } from './Checkout.jsx';
import { Icon, Photo } from '../ui.jsx';
import { fmt, orderNo, dateOf, STATUS } from '../lib.js';

export default function Profile() {
  const { user, logout, myAddrs, saveAddr, delAddr, orders, ordersReady } = useStore(), go = useNavigate();
  const [tab, setTab] = useState('orders'), [adding, setAdding] = useState(false);
  if (!user) return <Navigate to="/login?next=/profile" replace />;
  const spent = orders.filter(o => o.status !== 'cancelled').reduce((s, o) => s + o.totalPhp, 0);
  return (<div className="w" style={{ padding: '28px 24px' }}>
    <div className="card prof-head">
      <div className="avatar">{user.name.split(' ').map(w => w[0]).slice(0, 2).join('')}</div>
      <div className="grow"><h1 className="pg-title" style={{ margin: 0 }}>{user.name}</h1><span className="m small">{user.email}{user.since && ` · Member since ${dateOf(user.since)}`}</span></div>
      <div className="pstat"><b>{orders.length}</b><span className="m tiny">orders</span></div><div className="pstat"><b>{fmt(spent)}</b><span className="m tiny">total spent</span></div>
      {user.role === 'admin' && <Link className="btn sm" to="/admin">Admin dashboard</Link>}
      <button className="ghost sm" onClick={() => { logout(); go('/'); }}>Log out</button>
    </div>
    <div className="tabs">{[['orders', 'My orders'], ['addresses', 'Address book']].map(([k, t]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{t}</button>)}</div>
    {tab === 'orders' && (!ordersReady ? <div className="sk" style={{ height: 120 }} /> : orders.length ? orders.map(o => <Link to={`/order/${orderNo(o.id)}`} key={o.id} className="card order-row">
      <div className="thumbs">{o.items.slice(0, 3).map(i => <Photo key={i.id} l={i.laptop} h={52} className="clear tiny-ph" />)}</div>
      <div className="grow"><b>{orderNo(o.id)}</b><div className="m small">{dateOf(o.createdAt)} · {o.items.reduce((s, i) => s + i.quantity, 0)} item(s) · {o.items.map(i => i.laptop.model).join(', ')}</div></div>
      <span className={'status-chip ' + o.status}>{STATUS[o.status]}</span><b>{fmt(o.totalPhp)}</b></Link>)
      : <div className="card empty"><p className="m">No orders yet.</p><Link className="btn" to="/quiz">Find my laptop</Link></div>)}
    {tab === 'addresses' && <div>
      <div className="grid">{myAddrs.map(a => <div key={a.id} className="card addr"><div className="row between"><b><Icon n="pin" s={16} /> {a.label}</b><button className="link small" onClick={() => delAddr(a.id)}>Delete</button></div>
        <div>{[a.first, a.middle, a.last].filter(Boolean).join(' ')} · +63{a.mobile}</div><div className="m small">{[a.street, a.subdivision, a.city, a.province, a.zip].filter(Boolean).join(', ')}</div><span className="tag">{a.region}</span></div>)}</div>
      {myAddrs.length === 0 && !adding && <p className="m">No saved addresses yet.</p>}
      {adding ? <div className="card" style={{ marginTop: 14 }}><AddressForm onSave={async a => { if (await saveAddr(a)) setAdding(false); }} onCancel={() => setAdding(false)} /></div>
        : <button className="btn" style={{ marginTop: 14 }} onClick={() => setAdding(true)}>+ Add address</button>}</div>}
  </div>);
}
