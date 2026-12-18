import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useStore } from '../store.jsx';
import { Photo, Avail, LaptopCard, SkeletonGrid } from '../ui.jsx';
import { QUIZ, labelOf, fmt } from '../lib.js';

// The questions are asked here; the scoring runs on the server: POST /api/quiz/recommend
export default function Quiz() {
  const { quiz, setQuiz, addToCart, call } = useStore();
  const [sp] = useSearchParams();
  const done = a => QUIZ.every(q => a[q.key]);
  const [step, setStep] = useState(() => done(quiz) ? QUIZ.length : 0);
  const [editing, setEditing] = useState(false), [res, setRes] = useState(null), [err, setErr] = useState('');

  useEffect(() => {
    const u = sp.get('use');
    if (u && QUIZ[0].opts.some(o => o[0] === u)) { setQuiz({ use: u }); setStep(1); }
  }, []); // eslint-disable-line
  useEffect(() => {
    if (step < QUIZ.length || !done(quiz)) return;
    setRes(null); setErr('');
    const { use, portability, budget, priority, platform } = quiz;
    call('/quiz/recommend', { method: 'POST', body: { use, portability, budget, priority, platform } }).then(setRes).catch(e => setErr(e.message));
  }, [step, quiz]); // eslint-disable-line

  const pick = (key, val) => { const a = { ...quiz, [key]: val }; setQuiz(a); setStep(editing && done(a) ? QUIZ.length : step + 1); setEditing(false); };
  const restart = () => { setQuiz({}); setStep(0); setEditing(false); };

  if (step < QUIZ.length) {
    const q = QUIZ[step];
    return (<div key={step} className="w quiz">
      <div className="row between"><p className="m small">Question {step + 1} of {QUIZ.length}</p>{step > 0 && <button className="link small" onClick={() => setStep(step - 1)}>← Back</button>}</div>
      <div className="meter"><i style={{ width: (step + 1) / QUIZ.length * 100 + '%' }} /></div>
      <h1>{q.title}</h1><p className="m">{q.why}</p>
      <div className="qopts">{q.opts.map(([v, label, detail]) => (
        <button key={v} className={'card qopt ' + (quiz[q.key] === v ? 'sel' : '')} onClick={() => pick(q.key, v)}>
          <b>{label}</b>{detail && <span className="m small">{detail}</span>}</button>))}</div>
      {done(quiz) && <p><button className="ghost" onClick={() => setStep(QUIZ.length)}>Back to my results</button></p>}
    </div>);
  }

  const matches = res?.matches || [], others = res?.others || [];
  const cheapest = Math.min(...matches.slice(1).map(m => m.laptop.pricePhp));
  const tag = m => m.rank === 1 ? 'Best match' : m.laptop.pricePhp === cheapest ? 'Budget pick' : 'Also great';
  return (<div className="w" style={{ padding: '32px 24px' }}>
    <span className="eyebrow dark">Your results</span>
    <h1 className="pg-title">{!res ? 'Finding your matches…' : matches.length ? `Your top ${matches.length} match${matches.length > 1 ? 'es' : ''}` : 'No exact match in your budget'}</h1>
    <p className="m small" style={{ margin: '0 0 6px' }}>Your answers (tap one to change it):</p>
    <p className="row">{QUIZ.map((q, i) => <button key={q.key} className="chip" onClick={() => { setEditing(true); setStep(i); }}>{labelOf(q.key, quiz[q.key])} ✎</button>)}
      <button className="chip clear" onClick={restart}>Start over</button></p>
    {err && <div className="card out">{err}</div>}
    {!res && !err && <SkeletonGrid n={3} />}
    {res && !matches.length && <div className="card">We have no in-stock laptop for these answers inside your budget. See the options below, or <Link className="accent" to="/browse">browse everything</Link>.</div>}
    <div className="grid g3">
      {matches.map(m => (<div key={m.laptop.id} className={'card match ' + (m.rank === 1 ? 'sel' : '')}>
        <div className="row between"><span className={'tag ' + (m.rank === 1 ? 'hot' : '')}>{tag(m)}</span><span className="m tiny">Match score {Math.round(m.score / 45 * 100)}%</span></div>
        <Photo l={m.laptop} h={170} className="clear" /><div className="m tiny up">{m.laptop.brand}</div><h3>{m.laptop.model}</h3>
        <p className="m small">{m.reason}</p>
        <p className="row between"><b className="price">{fmt(m.laptop.pricePhp)}</b><Avail l={m.laptop} /></p>
        <p className="row"><Link className="ghost grow" to={`/product/${m.laptop.id}`}>Details</Link><button className="btn grow" onClick={() => addToCart(m.laptop.id)}>Add to cart</button></p>
      </div>))}
    </div>
    {others.length > 0 && <>
      <h2 className="sec">If you adjust your budget, these also fit</h2>
      <p className="m small">These match how you will use the laptop, but sit outside your budget range.</p>
      <div className="grid g3">{others.map(o => <LaptopCard key={o.laptop.id} l={o.laptop} tag={o.diffPhp > 0 ? fmt(o.diffPhp) + ' above budget' : fmt(-o.diffPhp) + ' below budget'} />)}</div></>}
  </div>);
}
