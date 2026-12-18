import { useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useStore } from '../store.jsx';
import { Icon } from '../ui.jsx';

export default function Login() {
  const { login, register, user } = useStore(), go = useNavigate(), [sp] = useSearchParams();
  const [mode, setMode] = useState('login'), [f, setF] = useState({ name: '', email: '', pw: '' }), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [show, setShow] = useState(false);
  const set = k => e => setF({ ...f, [k]: e.target.value });
  if (user && !busy) return <Navigate to={sp.get('next') || (user.role === 'admin' ? '/admin' : '/')} replace />;
  const submit = async e => {
    e.preventDefault(); const email = f.email.trim().toLowerCase();
    if (mode === 'reg' && !f.name.trim()) return setErr('Please enter your name.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setErr('Please enter a valid email address.');
    if (f.pw.length < 8) return setErr('Password must be at least 8 characters.');
    setBusy(true); setErr('');
    const m = await (mode === 'reg' ? register(f.name.trim(), email, f.pw) : login(email, f.pw));
    setBusy(false);
    if (m) return setErr(m);
    go(sp.get('next') || '/');
  };
  return (<div className="w auth">
    <div className="auth-side">
      <h2>Why create an account?</h2>
      {[['cart', 'Your cart is saved', 'Pick up where you left off on any device.'], ['truck', 'Track every order', 'See each step from payment to delivery.'], ['pin', 'Faster checkout', 'Save up to 10 delivery addresses.'], ['spark', 'Write reviews', 'Help other buyers choose.']]
        .map(([i, t, d]) => <div key={t} className="row nowrap perk"><Icon n={i} /><div><b>{t}</b><div className="small">{d}</div></div></div>)}
    </div>
    <div className="auth-form">
      <h1>{mode === 'login' ? 'Welcome back' : 'Create your account'}</h1>
      <p className="m">{mode === 'login' ? 'Log in to check out and see your orders.' : 'It takes less than a minute.'}</p>
      <form className="card" onSubmit={submit} noValidate>
        {mode === 'reg' && <label>Full name<input value={f.name} onChange={set('name')} autoComplete="name" /></label>}
        <label>Email<input type="email" value={f.email} onChange={set('email')} autoComplete="email" /></label>
        <label>Password<div className="pw"><input type={show ? 'text' : 'password'} value={f.pw} onChange={set('pw')} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} />
          <button type="button" className="link small" onClick={() => setShow(!show)}>{show ? 'Hide' : 'Show'}</button></div></label>
        {mode === 'reg' && <p className="tiny m" style={{ marginTop: -6 }}>At least 8 characters. Stored only as a secure bcrypt hash.</p>}
        {err && <p className="out small" role="alert">{err}</p>}
        <button className="btn full" disabled={busy}>{busy ? 'Please wait…' : mode === 'login' ? 'Log in' : 'Create account'}</button>
      </form>
      <p className="m" style={{ textAlign: 'center' }}>{mode === 'login' ? 'New to Zenith?' : 'Already have an account?'} <button className="link accent" onClick={() => { setErr(''); setMode(mode === 'login' ? 'reg' : 'login'); }}>
        {mode === 'login' ? 'Create an account' : 'Log in'}</button></p>
      <div className="card demo small"><b>Demo accounts</b><br />Customer: juan@zenith.ph / Customer123<br />Admin: admin@zenith.ph / Admin12345
        <div className="row"><button className="link small" onClick={() => { setMode('login'); setF({ name: '', email: 'juan@zenith.ph', pw: 'Customer123' }); }}>Fill customer</button>
          <button className="link small" onClick={() => { setMode('login'); setF({ name: '', email: 'admin@zenith.ph', pw: 'Admin12345' }); }}>Fill admin</button></div></div>
      <p className="tiny m" style={{ textAlign: 'center' }}><Link to="/help">Need help?</Link></p>
    </div>
  </div>);
}
