import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../ui.jsx';
import { REGIONS, fmt } from '../lib.js';

const A = {
  'Best for school': 'Look for at least 8GB of memory and a light body. Take the quiz and choose schoolwork.',
  'Best under ₱40,000': 'Open All Laptops, use the "30–50k" price chip, and sort by customer rating.',
  'What is RAM?': 'RAM is how many things your laptop can do at once. 8GB is fine for school, 16GB is better for multitasking.',
  'What is an SSD?': 'It is your laptop\'s storage. A bigger number means more room for files and apps.',
  'Mac or Windows?': 'Macs are simple, light, and have long battery life. Windows laptops offer more choices and lower prices.',
  'Where is my order?': 'Open My Account → My orders. Each order shows a tracking timeline from placed to delivered.',
  'Promo codes': 'Enter a code in your cart. PASKO10 gives 10% off ₱50,000+, STUDENT8 gives 8% off ₱25,000+, and ZENITH5 gives 5% off any order.',
};
const FAQ = [['How do I know a laptop is in stock?', 'Every laptop shows a live label from our database: In Stock, Only a few left, or Out of Stock.'],
  ['Do I need an account to buy?', 'You can fill your cart as a guest. To check out, create a free account; your cart moves into it automatically.'],
  ['How does the quiz choose laptops?', 'Our server scores every in-stock laptop against your 5 answers and shows your top 3 inside your budget.'],
  ['Which payment methods do you accept?', 'Debit/credit card and e-wallets (GCash, Maya). Orders are placed as pending and confirmed once payment is received. No cash on delivery.'],
  ['What is your warranty?', 'Every laptop has a 1-year manufacturer warranty. Returns are accepted within 7 days for unopened or defective units.'],
  ['Can I cancel an order?', 'Yes, while it is pending or paid. Contact us and the laptops go back into stock right away.']];

export default function Help() {
  const [chat, setChat] = useState([]);
  return (<div className="w" style={{ padding: '32px 24px' }}>
    <h1 className="pg-title">How can we help?</h1><p className="m">Answers in plain words, no tech jargon.</p>
    <div className="two">
      <div>
        <div className="card chat"><div className="bub">Hi! I'm the Zenith Help Assistant. Pick a question below.</div>
          {chat.map((k, i) => <div key={i}><div className="bub me">{k}</div><div className="bub">{A[k]}</div></div>)}
          <p className="row">{Object.keys(A).map(k => <button key={k} className="chip" onClick={() => setChat([...chat, k])}>{k}</button>)}</p></div>
        <h2 className="sec">Delivery fees</h2>
        <table className="card"><thead><tr><th>Region</th><th>Ships from</th><th>Time</th><th>Fee</th></tr></thead>
          <tbody>{REGIONS.map(r => <tr key={r.name}><td>{r.name}</td><td>{r.branch}</td><td>{r.days} days</td><td>{fmt(r.fee)}</td></tr>)}</tbody></table>
      </div>
      <div><h2 style={{ marginTop: 0 }}>Common questions</h2>
        {FAQ.map(([q, a]) => <details key={q} className="card faq"><summary><b>{q}</b></summary><p className="m small">{a}</p></details>)}
        <div className="card"><b>Contact us</b><p className="m small" style={{ margin: '6px 0 0' }}><Icon n="pin" s={14} /> Manila · Cebu · Davao branches<br />support@zenithsystems.ph · (02) 8123 4567<br />Mon–Sat, 9am–6pm</p></div>
        <p><Link className="btn" to="/quiz">Take the Find My Laptop quiz</Link></p></div>
    </div>
  </div>);
}
