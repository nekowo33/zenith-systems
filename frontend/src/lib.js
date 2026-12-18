// Shared helpers: formatting, labels, quiz questions and delivery regions.
export const fmt = n => '₱' + Number(n || 0).toLocaleString('en-PH');
export const availOf = l => l.stockQty === 0 ? ['Out of Stock', 'out'] : l.stockQty <= 5 ? ['Only ' + l.stockQty + ' left', 'low'] : ['In Stock', 'ok'];
export const USE = { school: 'school', office: 'office', creating: 'creating', gaming: 'gaming', programming: 'coding' };
export const TYPE = { everyday: 'Everyday', work: 'Work', gaming: 'Gaming', creator: 'Creator', programming: 'Programming', chromebook: 'Chromebook', two_in_one: '2-in-1', macbook: 'MacBook', budget: 'Budget' };
export const REGIONS = [
  { name: 'Metro Manila', branch: 'Manila branch', fee: 150, days: '2–3' },
  { name: 'Luzon (outside Metro Manila)', branch: 'Manila branch', fee: 250, days: '3–5' },
  { name: 'Visayas', branch: 'Cebu branch', fee: 200, days: '3–5' },
  { name: 'Mindanao', branch: 'Davao branch', fee: 250, days: '4–6' },
];
export const storageLabel = gb => gb >= 1000 ? gb / 1000 + 'TB' : gb + 'GB';
export const orderNo = id => 'ZS-' + String(id).padStart(5, '0');
export const dateOf = d => new Date(d).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' });
export const timeOf = d => new Date(d).toLocaleString('en-PH', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
export const STATUS = { pending: 'Order placed', paid: 'Payment confirmed', shipped: 'Shipped', delivered: 'Delivered', cancelled: 'Cancelled' };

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
