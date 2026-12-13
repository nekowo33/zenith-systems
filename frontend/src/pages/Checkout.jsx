import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useStore } from '../store.jsx';
import { fmt, PROMOS, REGIONS } from '../lib.js';

const EMPTY = { first: '', last: '', middle: '', mobile: '', backup: '', street: '', subdivision: '', zip: '', city: '', province: '', country: 'Philippines', region: '' };
const PAY = ['Debit/Credit Card', 'E-Wallet'];

// Turns the form fields into the address object that is saved in the address book (Profile page reads label/name/phone/address/region).
export const toAddress = f => ({
  ...f, label: f.city || 'Address', name: [f.first, f.middle, f.last].filter(Boolean).join(' '), phone: '+63' + f.mobile,
  address: [f.street, f.subdivision, f.city, f.province, f.zip, f.country].filter(Boolean).join(', '),
});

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
  const t = k => <input value={f[k]} onChange={set(k)} />;
  const phone = k => <div className="phone"><span>+63</span><input value={f[k]} inputMode="numeric" maxLength={10} onChange={set(k)} /></div>;
  return (<>
    <p className="grp">Name</p>
    <Row cols="1fr 1fr 90px"><Field label="First Name">{t('first')}</Field><Field label="Last Name">{t('last')}</Field><Field label="Middle Initial"><input value={f.middle} maxLength={2} onChange={set('middle')} /></Field></Row>
    <Row cols="1fr 1fr"><Field label="Mobile Number">{phone('mobile')}</Field><Field label="Backup Phone Number">{phone('backup')}</Field></Row>
    <p className="grp">Address</p>
    <Row cols="1.3fr 1fr 100px"><Field label="House/Bldg. No. & Street">{t('street')}</Field><Field label="Subdivision/Village">{t('subdivision')}</Field><Field label="ZIP Code">{t('zip')}</Field></Row>
    <Row cols="1fr 1fr"><Field label="City/Municipality">{t('city')}</Field><Field label="Province">{t('province')}</Field></Row>
    <Row cols="1fr 1fr"><Field label="Country">{t('country')}</Field>
      <Field label="Region (for delivery fee)"><select value={f.region} onChange={set('region')}><option value="">Select region</option>{REGIONS.map(r => <option key={r.name}>{r.name}</option>)}</select></Field></Row>
  </>);
}

export function AddressForm({ onSave }) {
  const [f, setF] = useState(EMPTY), [err, setErr] = useState('');
  const set = k => e => setF({ ...f, [k]: e.target.value });
  const save = e => { e.preventDefault(); const m = check(f); if (m) return setErr(m); onSave(toAddress(f)); };
  return (<form onSubmit={save}><Fields f={f} set={set} />{err && <p className="out small">{err}</p>}<button className="btn sm">Save address</button></form>);
}

export default function Checkout() {
  const { user, cart, find, myAddrs, saveAddr, promo, placeOrder } = useStore(), go = useNavigate();
  const [f, setF] = useState(myAddrs[0] ? { ...EMPTY, ...myAddrs[0] } : EMPTY);
  const [pay, setPay] = useState(''), [keep, setKeep] = useState(true), [err, setErr] = useState('');
  if (!user) return <Navigate to="/login?next=/checkout" replace />;
  const items = cart.map(c => ({ ...c, l: find(c.id) })).filter(x => x.l);
  if (!items.length) return <Navigate to="/cart" replace />;

  const set = k => e => setF({ ...f, [k]: e.target.value });
  const region = REGIONS.find(r => r.name === f.region);
  const sub = items.reduce((s, x) => s + x.q * x.l.pricePhp, 0), disc = Math.round(sub * (PROMOS[promo] || 0)), fee = region?.fee || 0, total = sub - disc + fee;
  const confirm = async () => {
    const m = check(f) || (!pay && 'Please choose a payment method.'); if (m) { setErr(m); window.scrollTo(0, 0); return; }
    const addr = toAddress(f);
    try {
      if (keep && !f.id) await saveAddr(addr);
      const id = await placeOrder({ items: items.map(x => ({ id: x.l.id, model: x.l.brand + ' ' + x.l.model, q: x.q, price: x.l.pricePhp })), sub, disc, fee, total, pay, addr, branch: region.branch });
      go('/order/' + id);
    } catch (e) { setErr(e.message); window.scrollTo(0, 0); }
  };

  return (<div className="w" style={{ padding: '28px 24px' }}>
    <h1 className="hb" style={{ fontSize: 40 }}>Checkout</h1>
    <p className="m">Fill out the information needed and payment to complete your order.</p>
    <div className="co">
      <div className="dcard">
        <h2 className="hb">Delivery Details</h2>
        {myAddrs.length > 0 && <label className="fld" style={{ marginBottom: 14 }}><span>Use a saved address</span>
          <select defaultValue="" onChange={e => { const a = myAddrs.find(x => x.id === +e.target.value); if (a) setF({ ...EMPTY, ...a }); }}>
            <option value="">Choose from my address book…</option>{myAddrs.map(a => <option key={a.id} value={a.id}>{a.label}: {a.address}</option>)}</select></label>}
        <Fields f={f} set={set} />
        {!f.id && <label className="small"><input type="checkbox" checked={keep} onChange={e => setKeep(e.target.checked)} />Save this address to my address book</label>}
        {err && <p className="out" style={{ fontWeight: 600 }}>{err}</p>}
      </div>
      <aside className="order">
        <h3>Your Order</h3>
        {items.map(x => <div className="line" key={x.l.id}><span>{x.l.model} x{x.q}</span><span>{fmt(x.q * x.l.pricePhp)}</span></div>)}
        {disc > 0 && <div className="line"><span>Promo {promo}</span><span>−{fmt(disc)}</span></div>}
        <div className="line"><span>Delivery{region && ` (from ${region.branch})`}</span><span>{region ? fmt(fee) : 'Select region'}</span></div>
        <hr />
        <div className="line big"><b>Total</b><b>{fmt(total)}</b></div>
        <p className="pm">Payment Method</p><p className="tiny">Please choose your payment method from the options below.</p>
        {PAY.map(p => <label className="line tiny" key={p}><span>{p}</span><input type="checkbox" checked={pay === p} onChange={() => setPay(pay === p ? '' : p)} /></label>)}
        <button className="pill" onClick={confirm}>Confirm Order</button>
        <p className="tiny" style={{ textAlign: 'center' }}>Delivery fee depends on the distance to our nearest branch.</p>
      </aside>
    </div>
  </div>);
}