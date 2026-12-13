import { Link } from 'react-router-dom';
import { useStore } from '../store.jsx';
import { Photo, Avail, useLine } from '../ui.jsx';
import { fmt } from '../lib.js';

const CHIPS = [['School', 'school'], ['Work', 'office'], ['Gaming', 'gaming'], ['Creating', 'creating'], ['Coding', 'programming']];
const NEEDS = [['School and everyday', 'Classes, documents, video calls', 'school'], ['Work and business', 'Multitasking and meetings that run smoothly', 'office'],
  ['Gaming', 'Smooth play for the games you love', 'gaming'], ['Creating', 'Editing, design, and coding power', 'creating']];

export default function Home() {
  const { laptops } = useStore();
  const ex = laptops.find(l => l.slug === 'apple-macbook-neo-256') || laptops[0];
  const stock = laptops.filter(l => l.stockQty > 5).slice(0, 3);
  return (<div className="w">
    <section className="hero">
      <div>
        <p className="accent" style={{ fontWeight: 700, fontSize: 20, margin: 0 }}>Shop with confidence,</p>
        <h1>The right laptop. The right price. Zero confusion.</h1>
        <p className="m" style={{ fontSize: 18 }}>Take our 1-minute quiz and get matched with laptops that are ready to ship.</p>
        <p><b>I mostly need it for…</b></p>
        <p className="row">{CHIPS.map(([t, k]) => <Link key={k} className="ghost" to={`/quiz?use=${k}`}>{t}</Link>)}</p>
        <p className="row"><Link className="btn" to="/quiz">Find my laptop</Link><span className="m small">About 1 minute</span></p>
      </div>
      <div className="card" style={{ padding: 24 }}>
        <p className="accent" style={{ fontWeight: 700, margin: '0 0 8px' }}>Example match</p>
        <Photo l={ex} h={150} />
        <h3>{ex.model}</h3>
        <p className="m">Great for school. Light enough to carry all day, battery lasts a full day.</p>
        <p className="row"><b style={{ fontSize: 24 }}>{fmt(ex.pricePhp)}</b><Avail l={ex} /></p>
      </div>
    </section>
    <div className="card strip">
      <span>✓ Secure checkout</span><span>✓ Warranty information on every laptop</span><span>✓ Real prices in PHP (₱)</span><span>✓ Live stock labels</span>
    </div>
    <h2>Or shop by what you need</h2>
    <div className="grid">{NEEDS.map(([t, d, k]) => <Link key={k} to={`/browse?use=${k}`} className="card"><b>{t}</b><p className="m small" style={{ margin: 0 }}>{d}</p></Link>)}</div>
    <h2>In stock right now</h2>
    <div className="grid">{stock.map(l => <Link key={l.id} to={`/product/${l.id}`} className="card hcard"><Photo l={l} h={90} />
      <div><b>{l.model}</b><p className="m small" style={{ margin: 0 }}>Great for: {useLine(l.useCases)}</p><b>{fmt(l.pricePhp)}</b> <Avail l={l} /></div></Link>)}</div>
  </div>);
}
