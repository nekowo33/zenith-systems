import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useStore } from '../store.jsx';
import { Photo, Avail, LaptopCard } from '../ui.jsx';
import { QUIZ, labelOf, recommend, fmt } from '../lib.js';

export default function Quiz() {
  const { laptops, quiz, setQuiz, addToCart } = useStore();
  const [sp] = useSearchParams();
  const done = a => QUIZ.every(q => a[q.key]);
  const [step, setStep] = useState(() => done(quiz) ? QUIZ.length : 0);
  const [editing, setEditing] = useState(false);

  useEffect(() => {        
    const u = sp.get('use');
    if (u && QUIZ[0].opts.some(o => o[0] === u)) { setQuiz({ use: u }); setStep(1); }
  }, []); // eslint-disable-line

  const pick = (key, val) => {
    const a = { ...quiz, [key]: val }; setQuiz(a);
    setStep(editing && done(a) ? QUIZ.length : step + 1); setEditing(false);
  };
  const restart = () => { setQuiz({}); setStep(0); setEditing(false); };

  if (step < QUIZ.length) {
    const q = QUIZ[step];
    return (<div key={step} className="w" style={{ maxWidth: 780, padding: '32px 24px' }}>
      <p className="m">Question {step + 1} of {QUIZ.length}</p>
      <div className="meter"><i style={{ width: (step + 1) / QUIZ.length * 100 + '%' }} /></div>
      <h1 style={{ fontSize: 34 }}>{q.title}</h1><p className="m">{q.why}</p>
      {q.opts.map(([v, label, detail]) => (
        <button key={v} className={'card ' + (quiz[q.key] === v ? 'sel' : '')} onClick={() => pick(q.key, v)}
          style={{ display: 'block', width: '100%', textAlign: 'left', marginBottom: 12, cursor: 'pointer', font: 'inherit', color: 'inherit' }}>
          <b>{label}</b>{detail && <div className="m small">{detail}</div>}
        </button>))}
      <p className="row">{step > 0 && <button className="ghost" onClick={() => setStep(step - 1)}>Back</button>}
        {done(quiz) && <button className="ghost" onClick={() => setStep(QUIZ.length)}>Back to my results</button>}</p>
    </div>);
  }

  const { matches, others } = recommend(laptops, quiz);
  const cheapest = Math.min(...matches.slice(1).map(m => m.laptop.pricePhp));
  const tag = m => m.rank === 1 ? 'Best match' : m.laptop.pricePhp === cheapest ? 'Budget pick' : 'Also great';
  return (<div className="w" style={{ padding: '32px 24px' }}>
    <h1 style={{ fontSize: 36 }}>{matches.length ? `Your top ${matches.length} match${matches.length > 1 ? 'es' : ''}` : 'No exact match in your budget'}</h1>
    <p className="m small" style={{ margin: '0 0 4px' }}>Tap an answer to change it:</p>
    <p className="row">{QUIZ.map((q, i) => <button key={q.key} className="ghost sm" onClick={() => { setEditing(true); setStep(i); }}>{labelOf(q.key, quiz[q.key])} ✎</button>)}
      <button className="ghost sm" onClick={restart}>Start over</button></p>
    {!matches.length && <div className="card">We have no in-stock laptop for these answers inside your budget. See the options below, or <Link className="accent" to="/browse">browse everything</Link>.</div>}
    <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(300px,1fr))' }}>
      {matches.map(m => (<div key={m.laptop.id} className={'card ' + (m.rank === 1 ? 'sel' : '')}>
        <span className={'tag ' + (m.rank === 1 ? 'hot' : '')}>{tag(m)}</span>
        <Photo l={m.laptop} h={140} /><h3>{m.laptop.brand} {m.laptop.model}</h3>
        <p className="m small">{m.reason}</p>
        <p className="row between"><b className="price">{fmt(m.laptop.pricePhp)}</b><Avail l={m.laptop} /></p>
        <p className="row"><Link className="ghost" to={`/product/${m.laptop.id}`}>View</Link><button className="btn" onClick={() => addToCart(m.laptop.id)}>Add to cart</button></p>
      </div>))}
    </div>
    {others.length > 0 && <>
      <h2>If you adjust your budget, these also fit</h2>
      <p className="m small">These match how you will use the laptop, but sit outside your budget range.</p>
      <div className="grid">{others.map(o => (<div key={o.laptop.id}>
        <span className="tag">{o.diff > 0 ? fmt(o.diff) + ' above your budget' : fmt(-o.diff) + ' below your budget'}</span><LaptopCard l={o.laptop} /></div>))}</div></>}
  </div>);
}
