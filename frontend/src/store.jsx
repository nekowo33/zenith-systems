// Global app state. Laptops, accounts (JWT) and orders go through the Zenith REST API (Express + MySQL).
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
  const [orders, setOrders] = useLocal('zs_orders', []);
  const [reviews, setReviews] = useLocal('zs_reviews', {});
  const [addrs, setAddrs] = useLocal('zs_addrs', {});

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
      setToken(d.token); setUser({ name: d.user.fullName, email: d.user.email }); return '';
    } catch (e) { return e.message; }
  };
  const register = (name, email, pw) => signIn('/auth/register', { fullName: name, email, password: pw });
  const login = (email, pw) => signIn('/auth/login', { email, password: pw });
  const logout = () => { setUser(null); setToken(null); };

  const myAddrs = user ? addrs[user.email] || [] : [];
  const saveAddr = a => { const x = { ...a, id: Date.now() }; setAddrs(m => ({ ...m, [user.email]: [...(m[user.email] || []), x] })); return x; };
  const delAddr = id => setAddrs(m => ({ ...m, [user.email]: (m[user.email] || []).filter(a => a.id !== id) }));

  // Checkout: copy the cart to the server (/api/cart), then POST /api/orders runs one DB transaction
  // (check stock, create order + items, reduce stock, clear cart). Delivery, payment, and address stay on this device.
  const placeOrder = async o => {
    if (!token) throw new Error('Please log in again to place your order.');
    const server = await api('/cart', { token });
    for (const it of server.items) await api('/cart/' + it.id, { method: 'DELETE', token });
    for (const c of cart) await api('/cart', { method: 'POST', token, body: { laptopId: c.id, quantity: c.q } });
    const res = await api('/orders', { method: 'POST', token });
    const order = { ...o, id: 'ZS-' + String(res.orderId).padStart(5, '0'), dbId: res.orderId, email: user.email, date: new Date().toISOString() };
    setOrders(os => [order, ...os]); setCart([]); setPromo('');
    loadLaptops(); // stock numbers now come back reduced from the database
    return order.id;
  };
  const addReview = (id, r) => setReviews(m => ({ ...m, [id]: [r, ...(m[id] || [])] }));

  const value = {
    laptops, apiOnline, find, theme, setTheme, user, logout, register, login,
    cart, cartCount: cart.reduce((s, c) => s + c.q, 0), addToCart, setQty, promo, setPromo,
    cmp, toggleCmp, clearCmp: () => setCmp([]), quiz, setQuiz,
    myAddrs, saveAddr, delAddr, orders: orders.filter(o => o.email === user?.email), placeOrder, reviews, addReview,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
