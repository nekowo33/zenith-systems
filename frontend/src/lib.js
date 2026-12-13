// Shared helpers: formatting, quiz definition, recommendation scoring, delivery and promo data.
export const fmt = n => '₱' + n.toLocaleString('en-PH');
export const availOf = l => l.stockQty === 0 ? ['Out of Stock', 'out'] : l.stockQty <= 5 ? ['Only ' + l.stockQty + ' left', 'low'] : ['In Stock', 'ok'];
export const USE = { school: 'school', office: 'office', creating: 'creating', gaming: 'gaming', programming: 'coding' };
export const TYPE = { everyday: 'Everyday', work: 'Work', gaming: 'Gaming', creator: 'Creator', programming: 'Programming', chromebook: 'Chromebook', two_in_one: '2-in-1', macbook: 'MacBook', budget: 'Budget' };
export const BUDGET = { under30k: [0, 30000], '30to50k': [30000, 50000], '50to80k': [50000, 80000], '80kplus': [80000, 1e9] };
export const REGIONS = [
  { name: 'Metro Manila', branch: 'Manila branch', fee: 150 },
  { name: 'Luzon (outside Metro Manila)', branch: 'Manila branch', fee: 250 },
  { name: 'Visayas', branch: 'Cebu branch', fee: 200 },
  { name: 'Mindanao', branch: 'Davao branch', fee: 250 },
];
export const PROMOS = { ZENITH5: 0.05 };
export const storageLabel = gb => gb >= 1000 ? gb / 1000 + 'TB' : gb + 'GB';

export const QUIZ = [
  { key: 'use', title: 'What will you mostly use it for?', why: 'This tells us how much power you need.', opts: [
    ['school', 'Schoolwork and everyday use', 'Documents, research, online classes, YouTube'],
    ['light', 'Everyday use with light gaming', 'Roblox, Minecraft, and other casual games on the computer'],
    ['office', 'Office and online work', 'Spreadsheets, video meetings, and multitasking'],
    ['gaming', 'Serious gaming', 'Modern 3D games such as Valorant, Call of Duty, and GTA'],
    ['creating', 'Creating', 'Photo and video editing, design, and animation'],
    ['programming', 'Programming and IT courses', 'Coding, virtual machines, and many apps open at once']] },
  { key: 'portability', title: 'Where will you use it most?', why: 'This helps us pick the right size and weight.', opts: [
    ['desk', 'At a desk or at home', 'Bigger screens and more power are fine'],
    ['carry', 'I carry it around every day', 'We favor light laptops'],
    ['both', 'Both', 'A balanced pick that works anywhere']] },
  { key: 'budget', title: 'What is your budget?', why: 'We show laptops inside your budget first.', opts: [
    ['under30k', 'Under ₱30,000'], ['30to50k', '₱30,000 – ₱50,000'], ['50to80k', '₱50,000 – ₱80,000'], ['80kplus', '₱80,000 and above']] },
  { key: 'priority', title: 'What matters most to you?', why: 'We use this to rank your matches.', opts: [
    ['battery', 'Long battery life'], ['power', 'Speed and power'], ['light', 'Light and slim'], ['screen', 'Best screen'], ['price', 'Lowest price']] },
  { key: 'platform', title: 'What kind of laptop do you prefer?', why: 'Mac laptops run macOS. The others run Windows or ChromeOS.', opts: [
    ['windows', 'Windows', 'The most choices, works with most programs'],
    ['mac', 'Mac', 'Simple, smooth, with long battery life'],
    ['any', 'No preference', 'Show me the best of everything']] },
];
export const labelOf = (key, val) => QUIZ.find(q => q.key === key).opts.find(o => o[0] === val)?.[1] || val;

const USES = { school: ['school'], light: ['school', 'gaming'], office: ['office'], gaming: ['gaming'], creating: ['creating'], programming: ['programming'] };

export function recommend(list, a) {
  const [lo, hi] = BUDGET[a.budget], want = USES[a.use];
  const fits = l => want.some(u => l.useCases.includes(u));
  const platOk = l => a.platform === 'any' || (a.platform === 'mac' ? l.os === 'macOS' : l.os.startsWith('Windows'));
  const score = l => {
    const p = a.priority, ded = /RTX/.test(l.gpu || '');
    let s = 5;
    s += p === 'battery' ? (l.batteryHours ? Math.min(25, l.batteryHours / 24 * 25) : 12)
      : p === 'power' ? Math.min(25, l.ramGb * 1.2 + (ded ? 8 : 0))
      : p === 'light' ? (l.weightKg ? Math.max(0, Math.min(25, (2.2 - l.weightKg) / 1.2 * 25)) : 12)
      : p === 'screen' ? (/OLED|Retina|2\.8K|WUXGA|120Hz|144Hz|165Hz/.test(l.display || '') ? 25 : 10)
      : Math.max(0, 25 - l.pricePhp / 4000);
    s += a.portability === 'carry' ? (l.weightKg ? (l.weightKg < 1.5 ? 15 : l.weightKg < 1.9 ? 8 : 0) : 7) : 10;
    return s;
  };
  const ranked = list.filter(l => l.stockQty > 0 && platOk(l) && fits(l)).map(l => ({ l, s: score(l) })).sort((x, y) => y.s - x.s || x.l.pricePhp - y.l.pricePhp);
  const inB = r => r.l.pricePhp >= lo && r.l.pricePhp < hi;
  const matches = ranked.filter(inB).slice(0, 3).map((r, i) => ({ rank: i + 1, laptop: r.l, reason: reason(r.l, a) }));
  const others = ranked.filter(r => !inB(r)).map(r => ({ laptop: r.l, diff: r.l.pricePhp >= hi ? r.l.pricePhp - hi : r.l.pricePhp - lo }))
    .sort((x, y) => Math.abs(x.diff) - Math.abs(y.diff)).slice(0, 6);
  return { matches, others };
}
function reason(l, a) {
  const bits = [];
  if (a.priority === 'battery' && l.batteryHours) bits.push('its battery lasts about ' + l.batteryHours + ' hours');
  if ((a.priority === 'light' || a.portability === 'carry') && l.weightKg) bits.push('it weighs only ' + l.weightKg + ' kg');
  if (a.priority === 'power') bits.push('it has ' + l.ramGb + 'GB of memory' + (/RTX/.test(l.gpu || '') ? ' and a gaming graphics card' : ''));
  if (a.priority === 'price') bits.push('it is a great price');
  if (a.priority === 'screen' && /OLED|Retina|2\.8K|WUXGA|120Hz|144Hz|165Hz/.test(l.display || '')) bits.push('it has a sharp, smooth screen');
  return 'Chosen because ' + (bits.length ? bits.join(' and ') : 'it fits how you will use it') + '.';
}
