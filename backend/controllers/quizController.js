const { query } = require('../db/pool');
const { LAPTOP_SELECT, toLaptop } = require('../db/mapper');
const { HttpError, wrap } = require('../middleware/error');

// The 5 quiz answers and what each one allows.
const USES = { school: ['school'], light: ['school', 'gaming'], office: ['office'], gaming: ['gaming'], creating: ['creating'], programming: ['programming'] };
const PORTABILITY = ['desk', 'carry', 'both'];
const BUDGETS = { under30k: [0, 30000], '30to50k': [30000, 50000], '50to80k': [50000, 80000], '80kplus': [80000, 1e9] };
const PRIORITIES = ['battery', 'power', 'light', 'screen', 'price'];
const PLATFORMS = ['windows', 'mac', 'any'];
const SHARP = /OLED|Retina|2\.8K|WUXGA|120Hz|144Hz|165Hz/;

// Match score out of 100. Every candidate already fits the use and platform (the SQL filters those): 35 points.
// Inside the budget: +25. The buyer's top priority: up to +25. Portability: up to +15.
// When a spec is not listed by the maker, the laptop gets half the points for it instead of zero.
function score(l, a, inBudget) {
  const dedicatedGpu = /RTX/.test(l.gpu || '');
  let s = 35 + (inBudget ? 25 : 0);
  switch (a.priority) {
    case 'battery': s += l.batteryHours ? Math.min(25, (l.batteryHours / 18) * 25) : 12.5; break;
    case 'power': s += Math.min(25, l.ramGb * 1.1 + (dedicatedGpu ? 8 : 0)); break;
    case 'light': s += l.weightKg ? Math.max(0, Math.min(25, ((2.3 - l.weightKg) / 1.1) * 25)) : 12.5; break;
    case 'screen': s += SHARP.test(l.display || '') ? 25 : 12.5; break;
    default: s += Math.max(5, 25 - Math.max(0, l.pricePhp - 20000) / 3000); // price: cheaper scores higher
  }
  if (a.portability === 'carry') s += l.weightKg ? (l.weightKg < 1.5 ? 15 : l.weightKg < 1.9 ? 10 : 3) : 7.5;
  else if (a.portability === 'desk') s += /1[5-8](\.\d)?-inch/.test(l.display || '') || !l.weightKg || l.weightKg >= 1.6 ? 15 : 10;
  else s += l.weightKg ? (l.weightKg < 1.9 ? 15 : 10) : 12;
  return Math.min(100, Math.round(s));
}

const USE_WORDS = { school: 'schoolwork', light: 'school and light games', office: 'office work', gaming: 'gaming', creating: 'creative work', programming: 'programming' };

// A plain-language reason the buyer can understand.
function reason(l, a, inBudget) {
  const bits = [`it is made for ${USE_WORDS[a.use]}`];
  if (inBudget) bits.push('it is inside your budget');
  if (a.priority === 'battery' && l.batteryHours) bits.push(`the battery lasts about ${l.batteryHours} hours`);
  if ((a.priority === 'light' || a.portability === 'carry') && l.weightKg) bits.push(`it weighs only ${l.weightKg} kg`);
  if (a.priority === 'power') bits.push(`it has ${l.ramGb}GB of memory${/RTX/.test(l.gpu || '') ? ' and a gaming graphics card' : ''}`);
  if (a.priority === 'price') bits.push('it is one of the best prices for what you get');
  if (a.priority === 'screen' && SHARP.test(l.display || '')) bits.push('it has a sharp, smooth screen');
  const last = bits.pop();
  return 'Chosen because ' + (bits.length ? bits.join(', ') + ' and ' + last : last) + '.';
}

// POST /api/quiz/recommend  { use, portability, budget, priority, platform }
// Returns the top 3 in-budget matches, plus up to 6 near-budget alternatives.
exports.recommend = wrap(async (req, res) => {
  const a = req.body || {};
  if (!USES[a.use]) throw new HttpError(400, `use must be one of: ${Object.keys(USES).join(', ')}`);
  if (!PORTABILITY.includes(a.portability)) throw new HttpError(400, `portability must be one of: ${PORTABILITY.join(', ')}`);
  if (!BUDGETS[a.budget]) throw new HttpError(400, `budget must be one of: ${Object.keys(BUDGETS).join(', ')}`);
  if (!PRIORITIES.includes(a.priority)) throw new HttpError(400, `priority must be one of: ${PRIORITIES.join(', ')}`);
  if (!PLATFORMS.includes(a.platform)) throw new HttpError(400, `platform must be one of: ${PLATFORMS.join(', ')}`);

  // The database does the hard filtering: active, in stock, right use case, right platform.
  const params = [USES[a.use]];
  let platformSql = '';
  if (a.platform === 'mac') platformSql = `AND l.os = 'macOS'`;
  if (a.platform === 'windows') platformSql = `AND l.os ILIKE 'Windows%'`;
  const rows = await query(
    `${LAPTOP_SELECT}
     WHERE l.is_active AND l.stock_qty > 0 ${platformSql}
       AND EXISTS (SELECT 1 FROM laptop_use_cases u WHERE u.laptop_id = l.id AND u.use_case = ANY($1::varchar[]))`,
    params
  );

  const [lo, hi] = BUDGETS[a.budget];
  const fits = (l) => l.pricePhp >= lo && l.pricePhp < hi;
  const ranked = rows.map(toLaptop).map((l) => ({ l, s: score(l, a, fits(l)) })).sort((x, y) => y.s - x.s || x.l.pricePhp - y.l.pricePhp);
  const inBudget = (r) => fits(r.l);
  const matches = ranked.filter(inBudget).slice(0, 3)
    .map((r, i) => ({ rank: i + 1, score: r.s, laptop: r.l, reason: reason(r.l, a, true) }));
  const others = ranked.filter((r) => !inBudget(r))
    .map((r) => ({ laptop: r.l, diffPhp: r.l.pricePhp >= hi ? r.l.pricePhp - hi : r.l.pricePhp - lo }))
    .sort((x, y) => Math.abs(x.diffPhp) - Math.abs(y.diffPhp)).slice(0, 6);
  res.json({ matches, others });
});
