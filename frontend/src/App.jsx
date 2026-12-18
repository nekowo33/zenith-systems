import { useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { StoreProvider } from './store.jsx';
import { Footer, Nav } from './ui.jsx';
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

function ScrollTop() { const { pathname } = useLocation(); useEffect(() => { window.scrollTo(0, 0); }, [pathname]); return null; }

function Shell() {
  const admin = useLocation().pathname.startsWith('/admin');
  return (<>
    <ScrollTop />{!admin && <Nav />}
    <main>
      <Routes>
        <Route path="/" element={<Home />} /><Route path="/browse" element={<Browse />} />
        <Route path="/product/:id" element={<Product />} /><Route path="/quiz" element={<Quiz />} />
        <Route path="/compare" element={<Compare />} /><Route path="/cart" element={<Cart />} />
        <Route path="/checkout" element={<Checkout />} /><Route path="/order/:id" element={<Order />} />
        <Route path="/login" element={<Login />} /><Route path="/profile" element={<Profile />} />
        <Route path="/help" element={<Help />} /><Route path="/admin/*" element={<Admin />} /><Route path="*" element={<Navigate to="/" />} />
      </Routes>
    </main>
    {!admin && <Footer />}
  </>);
}

export default function App() { return <StoreProvider><Shell /></StoreProvider>; }
