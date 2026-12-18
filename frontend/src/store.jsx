// Global app state. Laptops, accounts (JWT), addresses and orders all go through the Zenith REST API (Express + MySQL).
// If the API is offline, the site falls back to the sample catalog in data.js so it never shows a blank page.
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { LAPTOPS } from './data.js';

export const API = 'http://localhost:3000/api';
const Ctx = createContext();
export const useStore = () => useContext(Ctx);

async function api(path, { method = 'GET', body, token } = {}) {
  let r;
  try {
    r = await fetch(API + path, {
      method,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch { throw new Error('Cannot reach the server. Is the backend running on port 3000?'); }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || 'Request failed');
  return d;
}

const pad = n => 'ZS-' + String(n).padStart(5, '0');
// API order -> the shape the Order and Profile pages show
const mapOrder = o => ({
  id: pad(o.id), dbId: o.id, status: o.status, date: o.createdAt, promo: o.promoCode,
  items: o.items.map(i => ({ id: i.laptop.id, model: i.laptop.brand + ' ' + i.laptop.model, q: i.quantity, price: i.unitPricePhp })),
  sub: o.subtotalPhp, disc: o.discountPhp, fee: o.deliveryFeePhp, total: o.totalPhp,
  pay: o.paymentMethod || 'Not recorded', branch: o.branch || 'nearest branch', region: o.region,
  addr: { name: o.shipping?.name || 'Customer', phone: o.shipping?.phone, address: o.shipping?.address },
});
// API address -> the shape the Checkout form and Profile page use
const mapAddr = a => ({
  ...a, name: [a.first, a.middle, a.last].filter(Boolean).join(' '), phone: '+63' + a.mobile,
  address: [a.street, a.subdivision, a.city, a.province, a.zip, a.country].filter(Boolean).join(', '),
});

function useLocal(key, init) {
  const [v, setV] = useState(() => { try { return JSON.parse(localStorage.getItem(key)) ?? init; } catch { return init; } });
  useEffect(() => { localStorage.setItem(key, JSON.stringify(v)); }, [key, v]);
  return [v, setV];
}

export function StoreProvider({ children }) {
  const [laptops, setLaptops] = useState(LAPTOPS);
  const [apiOnline, setApiOnline] = useState(false);
  const [theme, setTheme] = useLocal('zs_theme', 'light');
  const [token, setToken] = useLocal('zs_token', null);
  const [user, setUser] = useLocal('zs_user', null);
  const [cart, setCart] = useLocal('zs_cart', []);
  const [cmp, setCmp] = useLocal('zs_cmp', []);
  const [quiz, setQuiz] = useLocal('zs_quiz', {});
  const [promo, setPromo] = useLocal('zs_promo', '');
  const [orders, setOrders] = useState([]), [ordersReady, setOrdersReady] = useState(false);
  const [myAddrs, setMyAddrs] = useState([]);
  const [reviews, setReviews] = useLocal('zs_reviews', {});

  useEffect(() => { document.documentElement.dataset.theme = theme; }, [theme]);

  // GET /api/laptops  (laptops come from the MySQL database)
  const loadLaptops = useCallback(() =>
    api('/laptops?limit=100').then(d => { setLaptops(d.items); setApiOnline(true); }).catch(() => setApiOnline(false)), []);
  useEffect(() => { loadLaptops(); }, [loadLaptops]);
  // A saved login without a token is an old demo session, so ask the person to log in again.
  useEffect(() => { if (user && !token) setUser(null); }, []); // eslint-disable-line

  const find = id => laptops.find(l => l.id === +id);
  const addToCart = (id, n = 1) => {
    const l = find(id); if (!l || l.stockQty < 1) return;
    setCart(c => c.some(i => i.id === id)
      ? c.map(i => i.id === id ? { ...i, q: Math.min(l.stockQty, i.q + n) } : i)
      : [...c, { id, q: Math.min(l.stockQty, n) }]);
  };
  const setQty = (id, q) => setCart(c => q < 1 ? c.filter(i => i.id !== id) : c.map(i => i.id === id ? { ...i, q: Math.min(find(id).stockQty, q) } : i));
  const toggleCmp = id => setCmp(c => c.includes(id) ? c.filter(x => x !== id) : c.length >= 3 ? (alert('You can compare up to 3 laptops.'), c) : [...c, id]);

  // POST /api/auth/register and /api/auth/login (bcrypt + JWT). Return '' on success, or an error message.
  const signIn = async (path, body) => {
    try {
      const d = await api(path, { method: 'POST', body });
      setToken(d.token); setUser({ name: d.user.fullName, email: d.user.email, role: d.user.role }); return '';
    } catch (e) { return e.message; }
  };
  const register = (name, email, pw) => signIn('/auth/register', { fullName: name, email, password: pw });
  const login = (email, pw) => signIn('/auth/login', { email, password: pw });
  const logout = () => { setUser(null); setToken(null); };

  // GET /api/orders and GET /api/addresses: a logged-in person's history lives in the database, so it follows them to any device.
  const loadOrders = useCallback(async () => {
    const d = await api('/orders', { token }); setOrders(d.orders.map(mapOrder)); setOrdersReady(true);
  }, [token]);
  const loadAddrs = useCallback(async () => {
    const d = await api('/addresses', { token }); setMyAddrs(d.addresses.map(mapAddr));
  }, [token]);
  useEffect(() => {
    if (!token) { setOrders([]); setOrdersReady(false); setMyAddrs([]); return; }
    const expired = e => { if (/token/i.test(e.message)) logout(); };
    loadOrders().catch(expired); loadAddrs().catch(expired);
    // GET /api/auth/me keeps the name and role fresh (for example right after someone is made an admin)
    api('/auth/me', { token }).then(d => setUser({ name: d.user.fullName, email: d.user.email, role: d.user.role })).catch(expired);
  }, [token]); // eslint-disable-line

  // POST /api/addresses and DELETE /api/addresses/:id
  const saveAddr = async a => {
    const { first, middle, last, mobile, backup, street, subdivision, zip, city, province, country, region, label } = a;
    try { await api('/addresses', { method: 'POST', token, body: { first, middle, last, mobile, backup, street, subdivision, zip, city, province, country, region, label } }); await loadAddrs(); return true; }
    catch (e) { alert(e.message); return false; }
  };
  const delAddr = async id => { try { await api('/addresses/' + id, { method: 'DELETE', token }); await loadAddrs(); } catch (e) { alert(e.message); } };

  // Checkout: copy the cart to the server (/api/cart), then POST /api/orders runs one DB transaction
  // (check stock, work out the totals, save order + items + delivery details, reduce stock, clear cart).
  const placeOrder = async o => {
    if (!token) throw new Error('Please log in again to place your order.');
    const server = await api('/cart', { token });
    for (const it of server.items) await api('/cart/' + it.id, { method: 'DELETE', token });
    for (const c of cart) await api('/cart', { method: 'POST', token, body: { laptopId: c.id, quantity: c.q } });
    const a = o.addr;
    const res = await api('/orders', { method: 'POST', token, body: {
      paymentMethod: o.pay, promoCode: promo,
      address: { first: a.first, middle: a.middle, last: a.last, mobile: a.mobile, backup: a.backup, street: a.street, subdivision: a.subdivision,
        zip: a.zip, city: a.city, province: a.province, country: a.country, region: a.region },
    } });
    setCart([]); setPromo('');
    await loadOrders();
    loadLaptops(); // stock numbers now come back reduced from the database
    return pad(res.orderId);
  };
  const addReview = (id, r) => setReviews(m => ({ ...m, [id]: [r, ...(m[id] || [])] }));

  const value = {
    laptops, apiOnline, find, call: (path, opts) => api(path, { ...opts, token }), reloadLaptops: loadLaptops, theme, setTheme, user, logout, register, login,
    cart, cartCount: cart.reduce((s, c) => s + c.q, 0), addToCart, setQty, promo, setPromo,
    cmp, toggleCmp, clearCmp: () => setCmp([]), quiz, setQuiz,
    myAddrs, saveAddr, delAddr, orders, ordersReady, placeOrder, reviews, addReview,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
