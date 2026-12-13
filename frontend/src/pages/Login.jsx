import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useStore } from '../store.jsx';

export default function Login() {
  const { login, register } = useStore(), go = useNavigate(), [sp] = useSearchParams();
  const [mode, setMode] = useState('login'), [f, setF] = useState({ name: '', email: '', pw: '' }), [err, setErr] = useState('');
  const set = k => e => setF({ ...f, [k]: e.target.value });
  const submit = async e => {
    e.preventDefault(); const email = f.email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setErr('Please enter a valid email address.');
    if (f.pw.length < 8) return setErr('Password must be at least 8 characters.');
    if (mode === 'reg' && !f.name.trim()) return setErr('Please enter your name.');
    const m = await (mode === 'reg' ? register(f.name.trim(), email, f.pw) : login(email, f.pw));
    if (m) return setErr(m); go(sp.get('next') || '/');
  };
  return (<div className="w" style={{ maxWidth: 460, padding: '40px 24px' }}>
    <h1 style={{ fontSize: 34 }}>{mode === 'login' ? 'Welcome back' : 'Create your account'}</h1>
    <form className="card" onSubmit={submit}>
      {mode === 'reg' && <label>Full name<input value={f.name} onChange={set('name')} /></label>}
      <label>Email<input value={f.email} onChange={set('email')} /></label>
      <label>Password<input type="password" value={f.pw} onChange={set('pw')} /></label>
      {err && <p className="out small">{err}</p>}
      <button className="btn" style={{ width: '100%' }}>{mode === 'login' ? 'Log in' : 'Sign up'}</button>
    </form>
    <p className="m" style={{ textAlign: 'center' }}><a href="#/login" className="accent" onClick={e => { e.preventDefault(); setErr(''); setMode(mode === 'login' ? 'reg' : 'login'); }}>
      {mode === 'login' ? 'New here? Create an account' : 'Have an account? Log in'}</a></p>
  </div>);
}
