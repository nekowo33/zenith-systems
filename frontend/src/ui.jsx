// Shared components: icons, Nav, Footer, Photo, Avail, Stars, LaptopCard, skeletons, toasts, trust badges, offline and 404 screens.
import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useStore } from './store.jsx';
import { fmt, availOf, USE, storageLabel } from './lib.js';

const P = {
  cart: 'M3 4h2l2.4 11.2a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 2-1.5L21 8H6.2M10 21h.01M18 21h.01',
  user: 'M20 21a8 8 0 0 0-16 0M12 13a5 5 0 1 0 0-10 5 5 0 0 0 0 10Z',
  moon: 'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z',
  sun: 'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10ZM12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4',
  search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16ZM21 21l-4.3-4.3',
  truck: 'M1 3h15v13H1zM16 8h4l3 3v5h-7M5.5 21a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM18.5 21a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z',
  shield: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10ZM9 12l2 2 4-4',
  lock: 'M5 11h14v10H5zM8 11V7a4 4 0 1 1 8 0v4',
  undo: 'M3 7v6h6M3.5 13A9 9 0 1 0 6 6.3L3 9',
  check: 'M20 6 9 17l-5-5',
  x: 'M18 6 6 18M6 6l12 12',
  spark: 'M12 3l1.9 5.8L20 10l-6.1 1.2L12 17l-1.9-5.8L4 10l6.1-1.2Z',
  pin: 'M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12ZM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z',
  box: 'M21 8 12 3 3 8v8l9 5 9-5V8ZM3 8l9 5 9-5M12 13v8',
};
export const Icon = ({ n, s = 20, ...r }) => (
  <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...r}><path d={P[n]} /></svg>);

export function Nav() {
  const { cartCount, user, cmp, theme, setTheme } = useStore(), go = useNavigate();
  const on = ({ isActive }) => isActive ? 'on' : '';
  return (<header className="hdr">
    <div className="promo-bar">🎄 Christmas sale: 10% off orders of ₱50,000+ with code <b>PASKO10</b> · Free laptop sleeve on every MacBook</div>
    <div className="top"><div className="w">
      <Link to="/" className="logo"><img src={`${import.meta.env.BASE_URL}logo.png`} alt="" />ZENITH SYSTEMS</Link>
      <form className="search" role="search" onSubmit={e => { e.preventDefault(); go('/browse?q=' + encodeURIComponent(e.target.q.value)); }}>
        <Icon n="search" s={18} /><input name="q" placeholder="Search laptops, brands or processors" aria-label="Search laptops" />
      </form>
      <div className="acts">
        <Link to={user ? (user.role === 'admin' ? '/admin' : '/profile') : '/login'} className="act"><Icon n="user" /><span>{user ? user.name.split(' ')[0] : 'Log in'}</span></Link>
        <Link to="/cart" className="act" aria-label={`Cart, ${cartCount} items`}><Icon n="cart" /><span>Cart</span>{cartCount > 0 && <b className="badge">{cartCount}</b>}</Link>
        <button className="act icon" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} aria-label="Switch light or dark mode" title="Switch light or dark mode"><Icon n={theme === 'dark' ? 'sun' : 'moon'} /></button>
      </div>
    </div></div>
    <nav className="bar"><div className="w">
      <NavLink to="/quiz" className={on}>Find My Laptop</NavLink>
      <NavLink to="/browse" end className={on}>All Laptops</NavLink>
      <Link to="/browse?use=gaming">Gaming</Link>
      <Link to="/browse?use=school">Students</Link>
      <Link to="/browse?type=MacBook">MacBook</Link>
      <NavLink to="/compare" className={on}>Compare{cmp.length > 0 && ` (${cmp.length})`}</NavLink>
      {user?.role === 'admin' && <NavLink to="/admin" className={on}>Admin</NavLink>}
      <NavLink to="/help" className={({ isActive }) => 'right' + (isActive ? ' on' : '')}>Help &amp; Support</NavLink>
    </div></nav>
  </header>);
}

export function Footer() {
  const { status } = useStore();
  return (<footer className="foot">
    <div className="w fcols">
      <div><Link to="/" className="logo sm"><img src={`${import.meta.env.BASE_URL}logo.png`} alt="" />ZENITH SYSTEMS</Link>
        <p className="m small">The right laptop, the right price, zero confusion. An online laptop store for the Philippines, with branches in Manila, Cebu and Davao.</p></div>
      <div><b>Shop</b><Link to="/quiz">Find My Laptop</Link><Link to="/browse">All laptops</Link><Link to="/browse?use=gaming">Gaming laptops</Link><Link to="/compare">Compare</Link></div>
      <div><b>Help</b><Link to="/help">Delivery &amp; fees</Link><Link to="/help">Payment options</Link><Link to="/help">Warranty &amp; returns</Link><Link to="/profile">Track my order</Link></div>
      <div><b>Contact</b><span className="m small">support@zenithsystems.ph</span><span className="m small">(02) 8123 4567 · Mon–Sat, 9am–6pm</span>
        <span className="m small"><Icon n="pin" s={14} /> Manila · Cebu · Davao</span></div>
    </div>
    <div className="w fbase small m">
      <span>© {new Date().getFullYear()} Zenith Systems · IPT project, Group 6, BSIT-3E. Demo store: no real payments are taken.</span>
      <span className={status === 'online' ? 'ok' : 'out'}>● {status === 'online' ? 'Live data from Supabase (PostgreSQL)' : 'Database offline'}</span>
    </div>
  </footer>);
}

export function Photo({ l, h = 130, className = '' }) {
  const [bad, setBad] = useState(false);
  if (bad) return <div className={'ph ' + className} style={{ height: h }}>{l.brand}<small>{l.model}</small></div>;
  return <img className={'ph ' + className} style={{ height: h }} alt={`${l.brand} ${l.model}`} loading="lazy"
    src={`${import.meta.env.BASE_URL}images/laptops/${l.slug}.png`} onError={() => setBad(true)} />;
}
export const Avail = ({ l }) => { const [t, c] = availOf(l); return <span className={'avail ' + c}>● {t}</span>; };
export const useLine = u => u.map(x => USE[x]).join(', ');

export function Stars({ v = 0, s = 14, count }) {
  return (<span className="stars" aria-label={`${v} out of 5 stars`}>
    {[1, 2, 3, 4, 5].map(i => <span key={i} style={{ fontSize: s }} className={i <= Math.round(v) ? 'on' : ''}>★</span>)}
    {count !== undefined && <span className="m small"> {v ? v.toFixed(1) : ''} ({count})</span>}
  </span>);
}

export function LaptopCard({ l, tag }) {
  const { cmp, toggleCmp, addToCart } = useStore();
  return (<div className="card pcard">
    {tag && <span className="tag hot">{tag}</span>}
    {l.stockQty > 0 && l.stockQty <= 5 && !tag && <span className="tag warn">Almost gone</span>}
    <Link to={`/product/${l.id}`} className="pimg"><Photo l={l} h={150} /></Link>
    <div className="m tiny up">{l.brand}</div>
    <h3><Link to={`/product/${l.id}`}>{l.model}</Link></h3>
    <p className="m small spec">{l.cpu} · {l.ramGb}GB · {storageLabel(l.storageGb)}</p>
    {l.rating?.count > 0 ? <Stars v={l.rating.average} count={l.rating.count} /> : <span className="m tiny">No reviews yet</span>}
    <div className="row between pb"><b className="price">{fmt(l.pricePhp)}</b><Avail l={l} /></div>
    <div className="row"><button className="btn sm grow" disabled={l.stockQty === 0} onClick={() => addToCart(l.id)}>{l.stockQty === 0 ? 'Sold out' : 'Add to cart'}</button>
      <label className="cmp"><input type="checkbox" checked={cmp.includes(l.id)} onChange={() => toggleCmp(l.id)} />Compare</label></div>
  </div>);
}

export const SkeletonGrid = ({ n = 6 }) => (
  <div className="grid">{Array.from({ length: n }, (_, i) => <div key={i} className="card sk-card"><div className="sk" style={{ height: 150 }} />
    <div className="sk" style={{ width: '40%' }} /><div className="sk" style={{ width: '85%', height: 18 }} /><div className="sk" style={{ width: '70%' }} /><div className="sk" style={{ width: '50%', height: 22 }} /></div>)}</div>);

export function Toasts() {
  const { toasts, dismiss } = useStore();
  return (<div className="toasts" role="status" aria-live="polite">
    {toasts.map(t => <div key={t.id} className={'toast ' + t.kind}><Icon n={t.kind === 'ok' ? 'check' : 'x'} s={16} /><span>{t.text}</span>
      {t.link && <Link to={t.link.to} onClick={() => dismiss(t.id)}>{t.link.label}</Link>}
      <button onClick={() => dismiss(t.id)} aria-label="Dismiss">×</button></div>)}
  </div>);
}

export const TRUST = [['truck', 'Nationwide delivery', 'From our Manila, Cebu and Davao branches'], ['shield', 'Official warranty', '1-year manufacturer warranty on every laptop'],
  ['lock', 'Secure checkout', 'Encrypted accounts, server-checked totals'], ['undo', '7-day returns', 'For unopened or defective units']];
export const TrustRow = ({ compact }) => (
  <div className={'trust' + (compact ? ' compact' : '')}>{TRUST.map(([i, t, d]) => <div key={t}><Icon n={i} s={compact ? 18 : 26} /><div><b>{t}</b>{!compact && <span className="m small">{d}</span>}</div></div>)}</div>);

export function Offline() {
  const { reloadLaptops } = useStore();
  return (<div className="w center-page"><div className="card big-msg">
    <div className="big-ic"><Icon n="box" s={40} /></div>
    <h1>The store is offline</h1>
    <p className="m">We can't reach the Zenith API or its Supabase database right now.</p>
    <ol className="m small left">
      <li>Start the server: open a terminal in the project folder and run <code>npm start</code>.</li>
      <li>If the server says the Supabase project is paused, restore it from the Supabase dashboard.</li>
    </ol>
    <button className="btn" onClick={reloadLaptops}>Try again</button>
  </div></div>);
}

export function NotFound() {
  return (<div className="w center-page"><div className="big-msg">
    <div className="big-404">404</div>
    <h1>This page took a different route</h1>
    <p className="m">The page you're looking for doesn't exist or was moved.</p>
    <p className="row center"><Link className="btn" to="/">Back to home</Link><Link className="ghost" to="/browse">Browse laptops</Link></p>
  </div></div>);
}
