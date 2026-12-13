// Global app state (cart, login, compare, quiz answers, orders...) saved in localStorage for the demo.
import { createContext, useContext, useEffect, useState } from 'react';
import { LAPTOPS } from './data.js';

export const USE_API = false, API = 'http://localhost:3000/api'; // set USE_API = true to load laptops from the backend
const Ctx = createContext();
export const useStore = () => useContext(Ctx);

function useLocal(key, init) {
  const [v, setV] = useState(() => { try { return JSON.parse(localStorage.getItem(key)) ?? init; } catch { return init; } });
  useEffect(() => { localStorage.setItem(key, JSON.stringify(v)); }, [key, v]);
  return [v, setV];
}

export function StoreProvider({ children }) {
  const [laptops, setLaptops] = useState(LAPTOPS);
  const [theme, setTheme] = useLocal('zs_theme', 'light');
  const [users, setUsers] = useLocal('zs_users', []);
  const [user, setUser] = useLocal('zs_user', null);
  const [cart, setCart] = useLocal('zs_cart', []);
  const [cmp, setCmp] = useLocal('zs_cmp', []);
  const [quiz, setQuiz] = useLocal('zs_quiz', {});
  const [promo, setPromo] = useLocal('zs_promo', '');
  const [orders, setOrders] = useLocal('zs_orders', []);
  const [reviews, setReviews] = useLocal('zs_reviews', {});
  const [addrs, setAddrs] = useLocal('zs_addrs', {});

  useEffect(() => { document.documentElement.dataset.theme = theme; }, [theme]);
  useEffect(() => {
    if (USE_API) fetch(API + '/laptops?limit=100').then(r => r.json()).then(d => setLaptops(d.items)).catch(() => {});
  }, []);

  const find = id => laptops.find(l => l.id === +id);
  const addToCart = (id, n = 1) => {
    const l = find(id); if (!l || l.stockQty < 1) return;
    setCart(c => c.some(i => i.id === id)
      ? c.map(i => i.id === id ? { ...i, q: Math.min(l.stockQty, i.q + n) } : i)
      : [...c, { id, q: Math.min(l.stockQty, n) }]);
  };
  const setQty = (id, q) => setCart(c => q < 1 ? c.filter(i => i.id !== id) : c.map(i => i.id === id ? { ...i, q: Math.min(find(id).stockQty, q) } : i));
  const toggleCmp = id => setCmp(c => c.includes(id) ? c.filter(x => x !== id) : c.length >= 3 ? (alert('You can compare up to 3 laptops.'), c) : [...c, id]);

  const register = (name, email, pw) => {
    if (users.some(u => u.email === email)) return 'Email already registered.';
    setUsers([...users, { name, email, pw }]); setUser({ name, email }); return '';
  };
  const login = (email, pw) => {
    const u = users.find(x => x.email === email && x.pw === pw);
    if (!u) return 'Invalid email or password.';
    setUser({ name: u.name, email }); return '';
  };
  const myAddrs = user ? addrs[user.email] || [] : [];
  const saveAddr = a => { const x = { ...a, id: Date.now() }; setAddrs(m => ({ ...m, [user.email]: [...(m[user.email] || []), x] })); return x; };
  const delAddr = id => setAddrs(m => ({ ...m, [user.email]: (m[user.email] || []).filter(a => a.id !== id) }));
  const placeOrder = o => {
    const order = { ...o, id: 'ZS-' + Date.now().toString().slice(-7), email: user.email, date: new Date().toISOString() };
    setOrders(os => [order, ...os]); setCart([]); setPromo(''); return order.id;
  };
  const addReview = (id, r) => setReviews(m => ({ ...m, [id]: [r, ...(m[id] || [])] }));

  const value = {
    laptops, find, theme, setTheme, user, logout: () => setUser(null), register, login,
    cart, cartCount: cart.reduce((s, c) => s + c.q, 0), addToCart, setQty, promo, setPromo,
    cmp, toggleCmp, clearCmp: () => setCmp([]), quiz, setQuiz,
    myAddrs, saveAddr, delAddr, orders: orders.filter(o => o.email === user?.email), placeOrder, reviews, addReview,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
