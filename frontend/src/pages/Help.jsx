import { useState } from 'react';
import { Link } from 'react-router-dom';

const A = {
  'Best for school': 'Look for at least 8GB of memory and a light body. Take the quiz and choose schoolwork.',
  'Best under ₱40,000': 'Open Browse, set the maximum price to 40000, and sort by price.',
  'What is RAM?': 'RAM is how many things your laptop can do at once. 8GB is fine for school, 16GB is better for multitasking.',
  'What is an SSD?': 'It is your laptop\'s storage. A bigger number means more room for files and apps.',
  'Mac or Windows?': 'Macs are simple, light, and have long battery life. Windows laptops offer more choices and lower prices.',
  'Delivery': 'It takes 4–5 business days to reach our nearest branch from the warehouse. The delivery fee depends on how far you are from that branch (demo rates).',
  'Payment': 'We accept e-wallet, bank transfer, and card payments (demo only, no real payment is taken).',
  'Warranty and returns': '1-year manufacturer warranty. Returns within 7 days if the laptop is unopened or defective.',
};
const FAQ = [['How do I know a laptop is in stock?', 'Every laptop shows a live label: In Stock, Only a few left, or Out of Stock.'],
  ['Do I need an account to buy?', 'Yes. Create a free account to check out, save addresses, and see your orders.'],
  ['How does the quiz choose laptops?', 'It scores every in-stock laptop against your answers and shows your top 3 inside your budget.'],
  ['Can I compare laptops?', 'Yes. Tick Compare on up to 3 laptops, then open Compare in the top menu.']];

export default function Help() {
  const [chat, setChat] = useState([]);
  return (<div className="w two" style={{ padding: '32px 24px' }}>
    <div><h1 style={{ fontSize: 36 }}>How can we help?</h1><p className="m">Pick a question and we will answer in plain words.</p>
      <div className="card"><div className="bub">Hi! Tell me what you need, or pick a question below.</div>
        {chat.map((k, i) => <div key={i}><div className="bub me">{k}</div><div className="bub">{A[k]}</div></div>)}
        <p className="row">{Object.keys(A).map(k => <button key={k} className="ghost sm" onClick={() => setChat([...chat, k])}>{k}</button>)}</p></div>
      <p><Link className="btn" to="/quiz">Take the Find My Laptop quiz</Link></p></div>
    <div><h2 style={{ marginTop: 0 }}>Common questions</h2>
      {FAQ.map(([q, a]) => <details key={q} className="card" style={{ marginBottom: 10 }}><summary><b>{q}</b></summary><p className="m small" style={{ marginBottom: 0 }}>{a}</p></details>)}
      <div className="card"><b>Contact us</b><p className="m small" style={{ margin: 0 }}>support@zenithsystems.example · 0900 000 0000</p></div></div>
  </div>);
}
