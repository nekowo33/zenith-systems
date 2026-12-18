import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useStore } from '../store.jsx';
import { Icon } from '../ui.jsx';
import { fmt, REGIONS, orderNo } from '../lib.js';

const EMPTY = { first: '', last: '', middle: '', mobile: '', backup: '', street: '', subdivision: '', zip: '', city: '', province: '', country: 'Philippines', region: '' };
const PAY = [['Debit/Credit Card', 'Visa, Mastercard, JCB. Pay securely after we confirm your order.'], ['E-Wallet', 'GCash or Maya. We send payment instructions to your account.']];

function check(f) {
  if (!f.first.trim() || !f.last.trim()) return 'Please enter your first and last name.';
  if (!/^9\d{9}$/.test(f.mobile)) return 'Enter your 10-digit mobile number after +63 (for example 9171234567).';
  if (f.backup && !/^\d{10}$/.test(f.backup)) return 'The backup number must be 10 digits after +63.';
  if (!f.street.trim() || !f.city.trim() || !f.province.trim()) return 'Please complete your street, city, and province.';
  if (!f.region) return 'Please choose your region so we can compute delivery.';
  return '';
}

const Field = ({ label, children }) => <label className="fld"><span>{label}</span>{children}</label>;
const Row = ({ cols, children }) => <div className="frow" style={{ gridTemplateColumns: cols }}>{children}</div>;

// The delivery form from the Figma prototype. Also reused by the Profile page (address book).
function Fields({ f, set }) {
  const t = k => <input value={f[k] || ''} onChange={set(k)} />;
  const phone = k => <div className="phone"><span>+63</span><input value={f[k] || ''} inputMode="numeric" maxLength={10} onChange={set(k)} /></div>;
  return (<>
    <p className="grp">Name</p>
    <Row cols="1fr 1fr 90px"><Field label="First name">{t('first')}</Field><Field label="Last name">{t('last')}</Field><Field label="M.I."><input value={f.middle || ''} maxLength={2} onChange={set('middle')} /></Field></Row>
    <Row cols="1fr 1fr"><Field label="Mobile number">{phone('mobile')}</Field><Field label="Backup number (optional)">{phone('backup')}</Field></Row>
    <p className="grp">Address</p>
    <Row cols="1.3fr 1fr 100px"><Field label="House/Bldg. No. & Street">{t('street')}</Field><Field label="Subdivision/Barangay">{t('subdivision')}</Field><Field label="ZIP code">{t('zip')}</Field></Row>
    <Row cols="1fr 1fr"><Field label="City/Municipality">{t('city')}</Field><Field label="Province">{t('province')}</Field></Row>
    <Row cols="1fr 1fr"><Field label="Country">{t('country')}</Field>
      <Field label="Region (sets the delivery fee)"><select value={f.region} onChange={set('region')}><option value="">Select region</option>{REGIONS.map(r => <option key={r.name}>{r.name}</option>)}</select></Field></Row>
  </>);
}

export function AddressForm({ onSave, onCancel }) {
  const [f, setF] = useState({ ...EMPTY, label: '' }), [err, setErr] = useState('');
  const set = k => e => setF({ ...f, [k]: e.target.value });
  const save = e => { e.preventDefault(); const m = check(f); if (m) return setErr(m); onSave({ ...f, label: f.label || f.city }); };
  return (<form onSubmit={save}><Field label="Label (e.g. Home, Dorm)"><input value={f.label} maxLength={60} onChange={set('label')} /></Field><Fields f={f} set={set} />
    {err && <p className="out small">{err}</p>}<p className="row"><button className="btn sm">Save address</button>{onCancel && <button type="button" className="ghost sm" onClick={onCancel}>Cancel</button>}</p></form>);
}

export default function Checkout() {
  const { user, cart, cartReady, find, myAddrs, saveAddr, promo, placeOrder } = useStore(), go = useNavigate();
  const [f, setF] = useState(myAddrs[0] ? { ...EMPTY, ...myAddrs[0] } : EMPTY);
  const [pay, setPay] = useState(''), [keep, setKeep] = useState(true), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  if (!user) return <Navigate to="/login?next=/checkout" replace />;
  const items = cart.map(c => ({ ...c, l: find(c.id) })).filter(x => x.l);
  if (!cartReady) return <div className="w" style={{ padding: 32 }}><div className="sk" style={{ height: 400 }} /></div>;
  if (!items.length && !busy) return <Navigate to="/cart" replace />;

  const set = k => e => setF({ ...f, [k]: e.target.value, id: undefined });
  const region = REGIONS.find(r => r.name === f.region);
  const sub = items.reduce((s, x) => s + x.q * x.l.pricePhp, 0);
  const disc = promo && sub >= promo.minSpendPhp ? Math.round(sub * promo.discountPercent / 100) : 0;
  const fee = region?.fee || 0, total = sub - disc + fee;
  const confirm = async () => {
    const m = check(f) || (!pay && 'Please choose a payment method.'); if (m) { setErr(m); window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    setBusy(true); setErr('');
    try {
      if (keep && !f.id) await saveAddr({ ...f, label: f.city });
      const id = await placeOrder({ pay, addr: f });
      go('/order/' + orderNo(id) + '?new=1');
    } catch (e) { setErr(e.message); setBusy(false); window.scrollTo({ top: 0, behavior: 'smooth' }); }
  };

  return (<div className="w" style={{ padding: '28px 24px' }}>
    <div className="steps-bar"><span className="done">Cart</span><span className="on">Delivery &amp; payment</span><span>Confirmation</span></div>
    <h1 className="pg-title">Checkout</h1>
    {err && <p className="alert" role="alert">{err}</p>}
    <div className="co">
      <div className="dcard">
        <h2>Delivery details</h2>
        {myAddrs.length > 0 && <label className="fld" style={{ marginBottom: 14 }}><span>Use a saved address</span>
          <select value={f.id || ''} onChange={e => { const a = myAddrs.find(x => x.id === +e.target.value); setF(a ? { ...EMPTY, ...a } : EMPTY); }}>
            <option value="">Enter a new address…</option>{myAddrs.map(a => <option key={a.id} value={a.id}>{a.label}: {a.street}, {a.city}</option>)}</select></label>}
        <Fields f={f} set={set} />
        {!f.id && <label className="small"><input type="checkbox" checked={keep} onChange={e => setKeep(e.target.checked)} />Save this address to my address book</label>}
        <h2 style={{ marginTop: 24 }}>Payment method</h2>
        <div className="pays">{PAY.map(([p, d]) => <label key={p} className={'pay ' + (pay === p ? 'sel' : '')}><input type="radio" name="pay" checked={pay === p} onChange={() => setPay(p)} />
          <div><b>{p}</b><span className="m small">{d}</span></div></label>)}</div>
        <p className="m small"><Icon n="lock" s={14} /> No card details are entered on this site. Your order is placed as <b>pending</b> and marked paid once payment is confirmed.</p>
      </div>
      <aside className="order">
        <h3>Your order</h3>
        {items.map(x => <div className="line" key={x.l.id}><span>{x.l.model} ×{x.q}</span><span>{fmt(x.q * x.l.pricePhp)}</span></div>)}
        <hr />
        <div className="line"><span>Subtotal</span><span>{fmt(sub)}</span></div>
        {disc > 0 && <div className="line"><span>Promo {promo.code}</span><span>−{fmt(disc)}</span></div>}
        <div className="line"><span>Delivery{region && ` (from ${region.branch})`}</span><span>{region ? fmt(fee) : 'Select region'}</span></div>
        <hr />
        <div className="line big"><b>Total</b><b>{fmt(total)}</b></div>
        {region && <p className="tiny">Arrives in {region.days} business days.</p>}
        <button className="pill" onClick={confirm} disabled={busy}>{busy ? 'Placing order…' : 'Place order'}</button>
        <p className="tiny" style={{ textAlign: 'center' }}>The server re-checks stock and totals before saving your order. <Link to="/cart" style={{ textDecoration: 'underline' }}>Edit cart</Link></p>
      </aside>
    </div>
  </div>);
}
