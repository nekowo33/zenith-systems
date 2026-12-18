import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useStore } from '../store.jsx';
import { AddressForm } from './Checkout.jsx';
import { fmt } from '../lib.js';

export default function Profile() {
  const { user, logout, myAddrs, saveAddr, delAddr, orders } = useStore(), go = useNavigate();
  const [tab, setTab] = useState('addresses'), [adding, setAdding] = useState(false);
  if (!user) return <Navigate to="/login?next=/profile" replace />;
  return (<div className="w" style={{ padding: '28px 24px' }}>
    <h1 style={{ fontSize: 34 }}>Hi, {user.name}</h1><p className="m">{user.email}</p>
    <p className="row">{[['addresses', 'Address book'], ['orders', 'My orders']].map(([k, t]) => <button key={k} className={'ghost ' + (tab === k ? 'on' : '')} onClick={() => setTab(k)}>{t}</button>)}
      <button className="ghost right" onClick={() => { logout(); go('/'); }}>Log out</button></p>
    {tab === 'addresses' && <div>
      {myAddrs.length === 0 && <p className="m">No saved addresses yet.</p>}
      {myAddrs.map(a => <div key={a.id} className="card row between" style={{ marginBottom: 10 }}><div><b>{a.label}</b><br />{a.name} · {a.phone}<br />{a.address} ({a.region})</div>
        <button className="ghost sm" onClick={() => delAddr(a.id)}>Delete</button></div>)}
      {adding ? <div className="card"><AddressForm onSave={async a => { if (await saveAddr(a)) setAdding(false); }} /></div> : <button className="btn" onClick={() => setAdding(true)}>+ Add address</button>}</div>}
    {tab === 'orders' && (orders.length ? orders.map(o => <Link to={`/order/${o.id}`} key={o.id} className="card row between" style={{ marginBottom: 10 }}>
      <span><b>{o.id}</b><br /><span className="m small">{new Date(o.date).toLocaleDateString('en-PH')} · {o.items.length} item(s) · <b style={{ textTransform: 'capitalize' }}>{o.status}</b></span></span><b>{fmt(o.total)}</b></Link>)
      : <p className="m">No orders yet.</p>)}
  </div>);
}
