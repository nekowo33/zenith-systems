// Small shared components: Nav, Footer, Photo, Avail, LaptopCard.
import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useStore } from './store.jsx';
import { fmt, availOf, USE, storageLabel } from './lib.js';

export function Nav() {
  const { cartCount, user, cmp, theme, setTheme } = useStore(), go = useNavigate();
  const on = ({ isActive }) => isActive ? 'on' : '';
  return (<header>
    <div className="top"><div className="w">
      <Link to="/" className="logo"><img src={`${import.meta.env.BASE_URL}logo.png`} alt="" />ZENITH SYSTEMS</Link>
      <form className="search" onSubmit={e => { e.preventDefault(); go('/browse?q=' + encodeURIComponent(e.target.q.value)); }}>
        <input name="q" placeholder="Search laptops (for example: Acer gaming)" aria-label="Search laptops" />
      </form>
      <Link to="/cart" title="Cart">Cart<span className="badge">{cartCount}</span></Link>
      <Link to={user ? '/profile' : '/login'} title="Account">{user ? user.name.split(' ')[0] : 'Log in'}</Link>
      <button className="ghost sm" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} title="Switch light or dark">◐</button>
    </div></div>
    <nav className="bar"><div className="w">
      <NavLink to="/quiz" className={on}>Find My Laptop</NavLink>
      <NavLink to="/browse" className={on}>Browse</NavLink>
      <NavLink to="/compare" className={on}>Compare ({cmp.length})</NavLink>
      {user?.role === 'admin' && <NavLink to="/admin" className={on}>Admin</NavLink>}
      <NavLink to="/help" className={({ isActive }) => 'right' + (isActive ? ' on' : '')}>Help &amp; Support</NavLink>
    </div></nav>
  </header>);
}

export function Footer() {
  const { apiOnline } = useStore();
  return (
  <footer className="foot"><div className="w row between small">
    <span className="m">Not sure? Ask our Help Assistant. Real prices in PHP, in-stock laptops only. {apiOnline ? '● Connected to Zenith API (MySQL)' : '○ Offline: showing sample data'}</span>
    <span className="row"><Link to="/help">Delivery</Link><Link to="/help">Payment</Link><Link to="/help">Warranty</Link></span>
  </div></footer>
  );
}

export function Photo({ l, h = 130 }) {
  const [bad, setBad] = useState(false);
  if (bad) return <div className="ph" style={{ height: h }}>Add photo<small>public/images/laptops/{l.slug}.png</small></div>;
  return <img className="ph" style={{ height: h, objectFit: 'contain', background: '#fff' }} alt={l.model}
    src={`${import.meta.env.BASE_URL}images/laptops/${l.slug}.png`} onError={() => setBad(true)} />;
}
export const Avail = ({ l }) => { const [t, c] = availOf(l); return <span className={c} style={{ fontSize: 13 }}>● {t}</span>; };
export const useLine = u => u.map(x => USE[x]).join(', ');

export function LaptopCard({ l }) {
  const { cmp, toggleCmp, addToCart } = useStore();
  return (<div className="card">
    <Link to={`/product/${l.id}`}><Photo l={l} /></Link>
    <div className="m small">{l.brand}</div>
    <h3 style={{ fontSize: 18 }}><Link to={`/product/${l.id}`}>{l.model}</Link></h3>
    <p className="m small" style={{ margin: '0 0 4px' }}>{l.cpu} · {l.ramGb}GB · {storageLabel(l.storageGb)}</p>
    <p className="m small" style={{ margin: '0 0 8px' }}>Great for: {useLine(l.useCases)}</p>
    <div className="row between" style={{ marginBottom: 10 }}><b className="price">{fmt(l.pricePhp)}</b><Avail l={l} /></div>
    <div className="row"><Link className="ghost sm" to={`/product/${l.id}`}>View</Link>
      <button className="btn sm" disabled={l.stockQty === 0} onClick={() => addToCart(l.id)}>Add to cart</button></div>
    <label style={{ display: 'block', marginTop: 8 }}><input type="checkbox" checked={cmp.includes(l.id)} onChange={() => toggleCmp(l.id)} />Compare</label>
  </div>);
}
