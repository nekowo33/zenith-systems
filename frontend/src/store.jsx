// Global app state. Every piece of store data comes from the Zenith REST API (Express + Supabase PostgreSQL).
// Only small preferences stay in the browser: theme, compare list, quiz answers, and a guest's cart before they log in.
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';

export const API = import.meta.env.VITE_API || '/api';
const Ctx = createContext();
export const useStore = () => useContext(Ctx);

// One helper for every API call: JSON in, JSON out, the token attached, and the server's { error } turned into an Error.
export async function api(path, { method = 'GET', body, token } = {}) {
  let r;
  try {
    r = await fetch(API + path, {
      method,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch { throw Object.assign(new Error('Cannot reach the Zenith server. Is it running?'), { offline: true }); }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(d.error || 'Request failed'), { status: r.status });
  return d;
}

function useLocal(key, init) {
  const [v, setV] = useState(() => { try { return JSON.parse(localStorage.getItem(key)) ?? init; } catch { return init; } });
  useEffect(() => { localStorage.setItem(key, JSON.stringify(v)); }, [key, v]);
  return [v, setV];
}

const toUser = u => ({ name: u.fullName, email: u.email, role: u.role, since: u.memberSince });
const fromServerCart = d => d.items.map(i => ({ id: i.laptop.id, q: i.quantity, itemId: i.id }));

export function StoreProvider({ children }) {
  const [laptops, setLaptops] = useState([]);
  const [status, setStatus] = useState('loading'); // loading | online | offline
  const [theme, setTheme] = useLocal('zs_theme', 'light');
  const [token, setToken] = useLocal('zs_token', null);
  const [user, setUser] = useLocal('zs_user', null);
  const [guestCart, setGuestCart] = useLocal('zs_cart', []);
  const [serverCart, setServerCart] = useState([]);
  const [cartFor, setCartFor] = useState(null); // which login the saved cart was loaded for (avoids a race right after login)
  const [cmp, setCmp] = useLocal('zs_cmp', []);
  const [quiz, setQuiz] = useLocal('zs_quiz', {});
  const [promo, setPromo] = useLocal('zs_promo2', null); // { code, discountPercent, description, minSpendPhp }
  const [orders, setOrders] = useState([]), [ordersReady, setOrdersReady] = useState(false);
  const [myAddrs, setMyAddrs] = useState([]);
  const [toasts, setToasts] = useState([]);
  const tid = useRef(0);

  useEffect(() => { document.documentElement.dataset.theme = theme; }, [theme]);

  // Toast notifications (replace browser alert boxes)
  const toast = useCallback((text, kind = 'ok', link) => {
    const id = ++tid.current;
    setToasts(t => [...t.slice(-2), { id, text, kind, link }]);
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 3800);
  }, []);
  const dismiss = id => setToasts(t => t.filter(x => x.id !== id));

  // GET /api/laptops : the catalog comes from the Supabase database
  const loadLaptops = useCallback(() =>
    api('/laptops?limit=100').then(d => { setLaptops(d.items); setStatus('online'); })
      .catch(e => setStatus(e.offline || e.status === 503 ? 'offline' : 'online')), []);
  useEffect(() => { loadLaptops(); }, [loadLaptops]);

  const logout = useCallback(() => { setUser(null); setToken(null); setServerCart([]); }, []); // eslint-disable-line
  const expired = useCallback(e => { if (e.status === 401) { logout(); toast('Your session ended. Please log in again.', 'warn'); } }, [logout, toast]);

  const loadOrders = useCallback(async () => {
    const d = await api('/orders', { token }); setOrders(d.orders); setOrdersReady(true);
  }, [token]);
  const loadAddrs = useCallback(async () => { const d = await api('/addresses', { token }); setMyAddrs(d.addresses); }, [token]);
  const loadCart = useCallback(async () => { const d = await api('/cart', { token }); setServerCart(fromServerCart(d)); }, [token]);

  // When a token appears (login, or page reload while logged in): merge the guest cart, then load the account's data.
  useEffect(() => {
    if (!token) { setOrders([]); setOrdersReady(false); setMyAddrs([]); setServerCart([]); setCartFor(null); return; }
    (async () => {
      try {
        if (guestCart.length) {
          const d = await api('/cart/merge', { method: 'POST', token, body: { items: guestCart.map(c => ({ laptopId: c.id, quantity: c.q })) } });
          setServerCart(fromServerCart(d)); setGuestCart([]);
        } else await loadCart();
        setCartFor(token);
        const me = await api('/auth/me', { token }); setUser(toUser(me.user));
        await Promise.all([loadOrders(), loadAddrs()]);
      } catch (e) { setCartFor(token); expired(e); }
    })();
  }, [token]); // eslint-disable-line

  const find = id => laptops.find(l => l.id === +id);
  const cart = token ? serverCart : guestCart;

  // Cart: logged in -> /api/cart (saved in the database). Guest -> the browser until they log in.
  const addToCart = async (id, n = 1) => {
    const l = find(id); if (!l || l.stockQty < 1) return false;
    if (token) {
      try { const d = await api('/cart', { method: 'POST', token, body: { laptopId: id, quantity: n } }); setServerCart(fromServerCart(d)); }
      catch (e) { expired(e); toast(e.message, 'err'); return false; }
    } else {
      const have = guestCart.find(i => i.id === id)?.q || 0;
      if (have + n > l.stockQty) { toast(`Only ${l.stockQty} in stock`, 'err'); return false; }
      setGuestCart(c => have ? c.map(i => i.id === id ? { ...i, q: have + n } : i) : [...c, { id, q: n }]);
    }
    toast(`${l.brand} ${l.model} added to your cart`, 'ok', { to: '/cart', label: 'View cart' });
    return true;
  };
  const setQty = async (id, q) => {
    const l = find(id);
    if (token) {
      const item = serverCart.find(i => i.id === id); if (!item) return;
      try {
        const d = q < 1 ? await api('/cart/' + item.itemId, { method: 'DELETE', token })
          : await api('/cart/' + item.itemId, { method: 'PATCH', token, body: { quantity: q } });
        setServerCart(fromServerCart(d));
      } catch (e) { expired(e); toast(e.message, 'err'); }
    } else {
      if (l && q > l.stockQty) return toast(`Only ${l.stockQty} in stock`, 'err');
      setGuestCart(c => q < 1 ? c.filter(i => i.id !== id) : c.map(i => i.id === id ? { ...i, q } : i));
    }
  };
  const toggleCmp = id => setCmp(c => {
    if (c.includes(id)) return c.filter(x => x !== id);
    if (c.length >= 3) { toast('You can compare up to 3 laptops.', 'warn'); return c; }
    toast('Added to compare', 'ok', { to: '/compare', label: 'Compare now' }); return [...c, id];
  });

  // POST /api/auth/register and /api/auth/login (bcrypt + JWT). Returns '' on success, or an error message.
  const signIn = async (path, body) => {
    try { const d = await api(path, { method: 'POST', body }); setUser(toUser(d.user)); setToken(d.token); toast('Welcome, ' + d.user.fullName.split(' ')[0] + '!'); return ''; }
    catch (e) { return e.message; }
  };
  const register = (name, email, pw) => signIn('/auth/register', { fullName: name, email, password: pw });
  const login = (email, pw) => signIn('/auth/login', { email, password: pw });

  // Promo codes are checked by the server: GET /api/promos/:code?subtotal=
  const applyPromo = async (code, subtotal) => {
    const d = await api(`/promos/${encodeURIComponent(code.trim())}?subtotal=${subtotal}`);
    setPromo(d.promo); return d.promo;
  };

  // POST /api/addresses and DELETE /api/addresses/:id
  const saveAddr = async a => {
    try { await api('/addresses', { method: 'POST', token, body: a }); await loadAddrs(); toast('Address saved'); return true; }
    catch (e) { expired(e); toast(e.message, 'err'); return false; }
  };
  const delAddr = async id => { try { await api('/addresses/' + id, { method: 'DELETE', token }); await loadAddrs(); toast('Address deleted'); } catch (e) { toast(e.message, 'err'); } };

  // POST /api/orders : the server checks out the saved cart in one database transaction.
  const placeOrder = async ({ pay, addr }) => {
    if (!token) throw new Error('Please log in again to place your order.');
    const res = await api('/orders', { method: 'POST', token, body: { paymentMethod: pay, promoCode: promo?.code || '', address: addr } });
    setServerCart([]); setPromo(null);
    await loadOrders(); loadLaptops(); // stock numbers come back reduced from the database
    return res.orderId;
  };

  const value = {
    laptops, status, find, token, call: (path, opts) => api(path, { ...opts, token }), reloadLaptops: loadLaptops,
    theme, setTheme, user, logout, register, login,
    cart, cartReady: !token || cartFor === token, cartCount: cart.reduce((s, c) => s + c.q, 0), addToCart, setQty, promo, setPromo, applyPromo,
    cmp, toggleCmp, clearCmp: () => setCmp([]), quiz, setQuiz,
    myAddrs, saveAddr, delAddr, orders, ordersReady, loadOrders, placeOrder, toast, toasts, dismiss,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
