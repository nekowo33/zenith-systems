import { useEffect } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { StoreProvider, useStore } from './store.jsx';
import { Footer, Nav, NotFound, Offline, SkeletonGrid, Toasts } from './ui.jsx';
import Home from './pages/Home.jsx';
import Browse from './pages/Browse.jsx';
import Product from './pages/Product.jsx';
import Quiz from './pages/Quiz.jsx';
import Compare from './pages/Compare.jsx';
import Cart from './pages/Cart.jsx';
import Checkout from './pages/Checkout.jsx';
import Order from './pages/Order.jsx';
import Login from './pages/Login.jsx';
import Profile from './pages/Profile.jsx';
import Help from './pages/Help.jsx';
import Admin from './pages/Admin.jsx';

const TITLES = { '/': 'Laptops for every need', '/browse': 'All laptops', '/quiz': 'Find My Laptop', '/compare': 'Compare', '/cart': 'Cart',
  '/checkout': 'Checkout', '/login': 'Log in', '/profile': 'My account', '/help': 'Help & Support' };

function ScrollTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
    document.title = (TITLES[pathname] || (pathname.startsWith('/admin') ? 'Admin' : 'Zenith Systems')) + ' · Zenith Systems';
  }, [pathname]);
  return null;
}

function Shell() {
  const { status } = useStore();
  const admin = useLocation().pathname.startsWith('/admin');
  const body = status === 'offline' ? <Offline />
    : status === 'loading' ? <div className="w" style={{ padding: '32px 24px' }}><div className="sk" style={{ width: 280, height: 36, marginBottom: 20 }} /><SkeletonGrid /></div>
    : <Routes>
        <Route path="/" element={<Home />} /><Route path="/browse" element={<Browse />} />
        <Route path="/product/:id" element={<Product />} /><Route path="/quiz" element={<Quiz />} />
        <Route path="/compare" element={<Compare />} /><Route path="/cart" element={<Cart />} />
        <Route path="/checkout" element={<Checkout />} /><Route path="/order/:id" element={<Order />} />
        <Route path="/login" element={<Login />} /><Route path="/profile" element={<Profile />} />
        <Route path="/help" element={<Help />} /><Route path="/admin/*" element={<Admin />} /><Route path="*" element={<NotFound />} />
      </Routes>;
  return (<>
    <ScrollTop />{!admin && <Nav />}
    <main>{body}</main>
    {!admin && <Footer />}
    <Toasts />
  </>);
}

export default function App() { return <StoreProvider><Shell /></StoreProvider>; }
