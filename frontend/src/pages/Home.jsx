import { Link } from 'react-router-dom';
import { useStore } from '../store.jsx';
import { Photo, LaptopCard, TrustRow, Icon } from '../ui.jsx';
import { fmt } from '../lib.js';

const NEEDS = [['School & everyday', 'Classes, documents, video calls', 'school', 'apple-macbook-neo-256'], ['Work & business', 'Multitasking and meetings that run smoothly', 'office', 'lenovo-thinkpad-e14-gen6-amd'],
  ['Gaming', 'Smooth play for the games you love', 'gaming', 'lenovo-loq-15arp10e'], ['Creating', 'Editing, design, and animation power', 'creating', 'apple-macbook-air-15-m5']];

export default function Home() {
  const { laptops } = useStore();
  const bySlug = s => laptops.find(l => l.slug === s);
  const hero = bySlug('apple-macbook-air-13-m5') || laptops[0];
  const heroSide = [bySlug('lenovo-loq-15arp10e'), bySlug('asus-vivobook-s15-k5504')].filter(Boolean);
  const newest = [...laptops].filter(l => l.stockQty > 0).sort((a, b) => (b.releaseYear || 0) - (a.releaseYear || 0) || a.id - b.id).slice(0, 4);
  const top = [...laptops].filter(l => l.rating.count).sort((a, b) => b.rating.average - a.rating.average || b.rating.count - a.rating.count).slice(0, 4);
  const deals = [...laptops].filter(l => l.stockQty > 0).sort((a, b) => a.pricePhp - b.pricePhp).slice(0, 4);
  const brands = [...new Set(laptops.map(l => l.brand))].sort();

  return (<>
    <section className="hero2"><div className="w hero-grid">
      <div className="hero-copy">
        <span className="eyebrow"><Icon n="spark" s={14} /> The peak of portable tech</span>
        <h1>The right laptop.<br />The right price.<br /><span className="grad">Zero confusion.</span></h1>
        <p className="lead">Answer 5 quick questions and get matched with laptops that are in stock and ready to ship anywhere in the Philippines.</p>
        <div className="row"><Link className="btn lg" to="/quiz">Find my laptop</Link><Link className="ghost lg on-dark" to="/browse">Browse all {laptops.length} laptops</Link></div>
        <div className="hero-stats"><div><b>{laptops.length}</b><span>laptops in stock</span></div><div><b>{brands.length}</b><span>trusted brands</span></div><div><b>3</b><span>branches nationwide</span></div></div>
      </div>
      {hero && <div className="hero-show">
        <Link to={`/product/${hero.id}`} className="hero-main">
          <span className="tag hot">New · {hero.releaseYear}</span>
          <Photo l={hero} h={260} className="clear" />
          <div className="row between"><div><div className="m tiny up">{hero.brand}</div><b>{hero.model}</b></div><b className="price">{fmt(hero.pricePhp)}</b></div>
        </Link>
        <div className="hero-minis">{heroSide.map(l => <Link key={l.id} to={`/product/${l.id}`} className="hero-mini"><Photo l={l} h={70} className="clear" /><div><b className="small">{l.model.replace(/\s*\(.*\)/, '')}</b><div className="small">{fmt(l.pricePhp)}</div></div></Link>)}</div>
      </div>}
    </div></section>

    <div className="w">
      <div className="brands">{brands.map(b => <Link key={b} to={`/browse?brand=${b}`}>{b}</Link>)}</div>
      <TrustRow />

      <div className="sec-head"><h2>Shop by what you need</h2><Link className="accent" to="/quiz">Not sure? Take the quiz →</Link></div>
      <div className="needs">{NEEDS.map(([t, d, k, slug]) => { const l = bySlug(slug); return (
        <Link key={k} to={`/browse?use=${k}`} className="need"><div><b>{t}</b><p className="small">{d}</p><span className="small">Shop now →</span></div>{l && <Photo l={l} h={110} className="clear" />}</Link>); })}</div>

      <div className="sec-head"><h2>New arrivals</h2><Link className="accent" to="/browse?sort=newest">See all →</Link></div>
      <div className="grid g4">{newest.map(l => <LaptopCard key={l.id} l={l} />)}</div>

      <section className="banner">
        <div><span className="eyebrow">Limited time</span><h2>Christmas sale: 10% off ₱50,000 and up</h2>
          <p>Use code <b>PASKO10</b> at checkout until January 6. Students also save 8% on orders of ₱25,000+ with <b>STUDENT8</b>.</p>
          <Link className="btn light" to="/browse?sort=price_desc">Shop premium laptops</Link></div>
      </section>

      {top.length > 0 && <><div className="sec-head"><h2>Top rated by customers</h2></div>
        <div className="grid g4">{top.map(l => <LaptopCard key={l.id} l={l} />)}</div></>}

      <div className="sec-head"><h2>Best value picks</h2><Link className="accent" to="/browse?sort=price_asc">Lowest prices →</Link></div>
      <div className="grid g4">{deals.map(l => <LaptopCard key={l.id} l={l} />)}</div>

      <section className="how">
        <h2>How Zenith works</h2>
        <div className="steps">{[['1', 'Tell us what you need', 'Five plain-language questions. No spec jargon.'], ['2', 'Get 3 honest matches', 'Ranked by your priority, inside your budget, in stock only.'],
          ['3', 'Compare and decide', 'See laptops side by side, with the best value highlighted.'], ['4', 'Track your delivery', 'From order placed to delivered, every step is shown.']]
          .map(([n, t, d]) => <div key={n}><span className="num">{n}</span><b>{t}</b><p className="m small">{d}</p></div>)}</div>
      </section>
    </div>
  </>);
}
