
import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  Routes, Route, Link, Navigate, useNavigate, useParams
} from 'react-router-dom';
import {
  Utensils, UserCircle, ShoppingCart, ArrowRight, Clock,
  CheckCircle, Trash2, Plus, Minus, LogOut, LayoutDashboard,
  ClipboardList, Menu as MenuIcon, X, MessageCircle, Send
} from 'lucide-react';
import api from './api';

const Auth = createContext(null);
const Cart = createContext(null);

const money = n => `₹${Number(n || 0).toFixed(0)}`;

const fallbackFoodImage = name => {
  const safe = String(name || 'Food').replace(/[<>&"']/g, '');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="700" height="520"><rect width="100%" height="100%" fill="#f2d3a8"/><text x="50%" y="50%" font-size="35" text-anchor="middle" fill="#263746">${safe}</text></svg>`;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
};

const slugify = value =>
  String(value || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

const getShopLogo = shopName =>
  `/images/shops/${slugify(shopName)}-logo.jpg`;

const getDishImage = (shopName, itemName) => {
  const shop = slugify(shopName);
  const dish = slugify(itemName);
  return `/images/dishes/${shop}-${dish}.jpg`;
};

function useAuth() {
  return useContext(Auth);
}

function useCart() {
  return useContext(Cart);
}

function App() {
  const [token, setToken] = useState(localStorage.getItem('sc_token'));
  const [user, setUser] = useState(
    JSON.parse(localStorage.getItem('sc_user') || 'null')
  );
  const [cart, setCart] = useState(
    JSON.parse(localStorage.getItem('sc_cart') || 'null')
  );

  useEffect(() => {
    if (token) {
      api.get('/auth/me')
        .then(r => {
          setUser(r.data.user);
          localStorage.setItem('sc_user', JSON.stringify(r.data.user));
        })
        .catch(() => {
          localStorage.removeItem('sc_token');
          localStorage.removeItem('sc_user');
          setToken(null);
          setUser(null);
        });
    }
  }, [token]);

  useEffect(() => {
    if (cart) {
      localStorage.setItem('sc_cart', JSON.stringify(cart));
    } else {
      localStorage.removeItem('sc_cart');
    }
  }, [cart]);

  const login = data => {
    localStorage.setItem('sc_token', data.token);
    localStorage.setItem('sc_user', JSON.stringify(data.user));
    setToken(data.token);
    setUser(data.user);
  };

  const logout = () => {
    localStorage.removeItem('sc_token');
    localStorage.removeItem('sc_user');
    setToken(null);
    setUser(null);
  };

  const cartApi = {
    cart,
    setCart,
    add: (shop, item) => {
      setCart(old => {
        if (old && old.shopId !== shop._id) {
          if (!window.confirm(
            'Your cart contains items from another shop. Clear it and add this item?'
          )) return old;
          old = null;
        }

        const lines = old?.items || [];
        const found = lines.find(x => x._id === item._id);

        return {
          shopId: shop._id,
          shopName: shop.name,
          items: found
            ? lines.map(x =>
                x._id === item._id
                  ? { ...x, quantity: x.quantity + 1 }
                  : x
              )
            : [...lines, { ...item, quantity: 1 }]
        };
      });
    }
  };

  return (
    <Auth.Provider value={{ user, token, login, logout }}>
      <Cart.Provider value={cartApi}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/shops/:id" element={<ShopMenu />} />
          <Route path="/cart" element={<Protected><CartPage /></Protected>} />
          <Route path="/orders" element={<Protected><Orders /></Protected>} />
          <Route path="/orders/:id" element={<Protected><TrackOrder /></Protected>} />
          <Route path="/dashboard" element={<Protected><Dashboard /></Protected>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Cart.Provider>
    </Auth.Provider>
  );
}

function Protected({ children }) {
  const { user } = useAuth();
  return user ? children : <Navigate to="/login" />;
}

function Navbar() {
  const { user, logout } = useAuth();
  const { cart } = useCart();
  const [count, setCount] = useState(0);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setCount(cart?.items?.reduce((a, x) => a + x.quantity, 0) || 0);
  }, [cart]);

  return (
    <header className="navbar">
      <Link to="/" className="brand">
        <span className="brand-icon"><Utensils /></span>
        <span><b>Smart Canteen</b><small>ITM Gwalior</small></span>
      </Link>

      <button className="mobile-menu" onClick={() => setOpen(!open)}>
        {open ? <X /> : <MenuIcon />}
      </button>

      <nav className={open ? 'nav-links show' : 'nav-links'}>
        <Link to="/" onClick={() => setOpen(false)}>Home</Link>
        <Link to="/#shops" onClick={() => setOpen(false)}>Shops</Link>
        {user && <Link to="/orders" onClick={() => setOpen(false)}>My Orders</Link>}
        {user && (
          <Link to="/dashboard" onClick={() => setOpen(false)}>
            {user.role === 'student' ? 'Dashboard' : 'Management'}
          </Link>
        )}

        <Link className="cart-link" to="/cart">
          <ShoppingCart size={17} /> Cart
          {count > 0 && <span className="count">{count}</span>}
        </Link>

        {user ? (
          <div className="user-menu">
            <UserCircle size={19} />
            <span>{user.name.split(' ')[0]}</span>
            <button onClick={logout} title="Logout"><LogOut size={16} /></button>
          </div>
        ) : (
          <Link className="nav-login" to="/login">Login</Link>
        )}
      </nav>
    </header>
  );
}

function Home() {
  const [shops, setShops] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/shops')
      .then(r => setShops(r.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <>
      <Navbar />
      <main className="container">
        <section className="hero">
          <div className="hero-copy">
            <span className="eyebrow">ITM GWALIOR · CAMPUS FOOD</span>
            <h1>Welcome to <em>Smart Canteen</em></h1>
            <p>
              Order from multiple canteen shops, get notified when your
              order is ready, and pick it up without waiting.
            </p>
            <div className="hero-actions">
              <a className="btn primary" href="#shops">
                Browse Shops <ArrowRight size={17} />
              </a>
              <Link className="btn outline-light" to="/orders">My Orders</Link>
            </div>
          </div>
          <div className="hero-photo" />
        </section>

        <section id="shops" className="section">
          <div className="section-heading">
            <div>
              <span className="eyebrow orange">YOUR CAMPUS, YOUR FOOD</span>
              <h2>Canteen Shops <span className="muted">({shops.length})</span></h2>
            </div>
            <p>Choose your favourite counter</p>
          </div>

          {loading ? (
            <div className="loading">Loading canteens...</div>
          ) : shops.length === 0 ? (
            <div className="empty">
              No shops found. Start the backend and run <code>npm run seed</code>.
            </div>
          ) : (
            <div className="shop-grid">
              {shops.map(s => (
                <Link className="shop-card" to={`/shops/${s._id}`} key={s._id}>
                  <div className="shop-image">
                    <img
                      src={getShopLogo(s.name)}
                      alt={s.name}
                      onError={e => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = fallbackFoodImage(s.name);
                      }}
                    />
                    <span className={s.isOpen ? 'status open' : 'status closed'}>
                      {s.isOpen ? 'Open' : 'Closed'}
                    </span>
                  </div>
                  <div className="shop-info">
                    <h3>{s.name}</h3>
                    <p>{s.description}</p>
                    <span className="shop-cta">
                      Explore menu <ArrowRight size={15} />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>

        <section className="how section">
          <div>
            <span className="eyebrow orange">SIMPLE & QUICK</span>
            <h2>Your food in four easy steps</h2>
          </div>
          <div className="steps">
            {[
              ['01', 'Choose a canteen'],
              ['02', 'Explore the menu'],
              ['03', 'Place your order'],
              ['04', 'Pick up when ready']
            ].map(x => (
              <div className="step" key={x[0]}>
                <b>{x[0]}</b><span>{x[1]}</span>
              </div>
            ))}
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}

function AuthShell({ title, subtitle, children, footer }) {
  return (
    <div className="auth-page">
      <Link to="/" className="auth-brand">
        <span className="brand-icon"><Utensils /></span>
        <span><b>Smart Canteen</b><small>ITM Gwalior</small></span>
      </Link>
      <div className="auth-card">
        <div className="auth-mark"><Utensils /></div>
        <h1>{title}</h1>
        <p className="muted">{subtitle}</p>
        {children}
        <div className="auth-footer">{footer}</div>
      </div>
    </div>
  );
}

function Login() {
  const { login } = useAuth();
  const nav = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const r = await api.post('/auth/login', { email, password });
      login(r.data);
      nav('/');
    } catch (e) {
      setError(e.response?.data?.message || 'Unable to log in. Check the backend connection.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell
      title="Student Login"
      subtitle="Login to your Smart Canteen account"
      footer={<>Don't have an account? <Link to="/register">Register</Link></>}
    >
      <form onSubmit={submit} className="form">
        <label>Email
          <input type="email" required value={email}
            onChange={e => setEmail(e.target.value)} placeholder="you@example.com" />
        </label>
        <label>Password
          <input type="password" required value={password}
            onChange={e => setPassword(e.target.value)} placeholder="Enter password" />
        </label>
        {error && <div className="error">{error}</div>}
        <button className="btn primary full" disabled={busy}>
          {busy ? 'Logging in...' : 'Login'}
        </button>
      </form>
    </AuthShell>
  );
}

function Register() {
  const { login } = useAuth();
  const nav = useNavigate();
  const [form, setForm] = useState({
    name: '', phone: '', rollNumber: '', email: '',
    password: '', confirmPassword: ''
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const change = e => setForm({ ...form, [e.target.name]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setError('');

    if (form.password !== form.confirmPassword) {
      return setError('Passwords do not match.');
    }

    setBusy(true);
    try {
      const r = await api.post('/auth/register', form);
      login(r.data);
      nav('/');
    } catch (e) {
      setError(e.response?.data?.message || 'Registration failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell
      title="Create Student Account"
      subtitle="Register to start ordering from the canteen"
      footer={<>Already have an account? <Link to="/login">Login</Link></>}
    >
      <form onSubmit={submit} className="form">
        <label>Full Name
          <input name="name" required value={form.name} onChange={change} placeholder="Your full name" />
        </label>
        <label>Phone Number
          <input name="phone" required value={form.phone} onChange={change} placeholder="10-digit phone number" />
        </label>
        <label>College Roll Number
          <input name="rollNumber" required minLength="2" maxLength="20"
            pattern="[A-Za-z0-9-]+" value={form.rollNumber} onChange={change}
            placeholder="Enter your roll number" />
        </label>
        <label>Email (College / Personal)
          <input type="email" name="email" required value={form.email}
            onChange={change} placeholder="you@example.com" />
        </label>
        <label>Password
          <input type="password" name="password" minLength="8" required
            value={form.password} onChange={change} placeholder="At least 8 characters" />
        </label>
        <label>Confirm Password
          <input type="password" name="confirmPassword" required
            value={form.confirmPassword} onChange={change} placeholder="Re-enter password" />
        </label>
        {error && <div className="error">{error}</div>}
        <button className="btn primary full" disabled={busy}>
          {busy ? 'Creating account...' : 'Register'}
        </button>
      </form>
    </AuthShell>
  );
}

function ShopMenu() {
  const { id } = useParams();
  const [shop, setShop] = useState(null);
  const [items, setItems] = useState([]);
  const [category, setCategory] = useState('All');
  const [search, setSearch] = useState('');
  const { add } = useCart();

  useEffect(() => {
    Promise.all([api.get(`/shops/${id}`), api.get(`/menu/${id}`)])
      .then(([s, m]) => {
        setShop(s.data);
        setItems(m.data);
      })
      .catch(() => {});
  }, [id]);

  if (!shop) {
    return <><Navbar /><main className="container loading">Loading menu...</main></>;
  }

  const cats = ['All', ...new Set(items.map(i => i.category))];
  const shown = items.filter(i =>
    (category === 'All' || i.category === category) &&
    i.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <>
      <Navbar />
      <main className="container">
        <Link className="back" to="/">← Back to Shops</Link>

        <section className="shop-hero" style={{
          backgroundImage: `linear-gradient(90deg,rgba(10,25,37,.92),rgba(10,25,37,.22)),url(${shop.image})`
        }}>
          <div>
            <h1>{shop.name}</h1>
            <p>{shop.description}</p>
            <span className={shop.isOpen ? 'status open' : 'status closed'}>
              {shop.isOpen ? 'Open' : 'Closed'}
            </span>
            <span className="hours"><Clock size={15} /> {shop.openingHours}</span>
          </div>
        </section>

        <section className="section menu-section">
          <div className="section-heading">
            <div>
              <span className="eyebrow orange">FRESH FROM THE COUNTER</span>
              <h2>Explore Menu</h2>
            </div>
            <input className="search" value={search}
              onChange={e => setSearch(e.target.value)} placeholder="Search food..." />
          </div>

          <div className="filters">
            {cats.map(c => (
              <button key={c} className={category === c ? 'filter active' : 'filter'}
                onClick={() => setCategory(c)}>{c}</button>
            ))}
          </div>

          {shown.length ? (
            <div className="menu-grid">
              {shown.map(item => (
                <article className="food-card" key={item._id}>
                  <img
                    src={getDishImage(shop.name, item.name)}
                    alt={item.name}
                    loading="lazy"
                    onError={e => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = fallbackFoodImage(item.name);
                    }}
                  />
                  <div className="food-detail">
                    <h3>{item.name}</h3>
                    <p>{item.description}</p>
                    <b>{money(item.price)}</b>
                  </div>
                  <button className="add-btn" disabled={!item.isAvailable || !shop.isOpen}
                    onClick={() => add(shop, item)}>
                    {item.isAvailable ? 'Add' : 'Unavailable'}
                  </button>
                </article>
              ))}
            </div>
          ) : (
            <div className="empty">No matching items found.</div>
          )}
        </section>
      </main>
      <Footer />
    </>
  );
}

function CartPage() {
  const { cart, setCart } = useCart();
  const nav = useNavigate();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const items = cart?.items || [];
  const total = items.reduce((a, x) => a + x.price * x.quantity, 0);

  function update(id, delta) {
    setCart(c => ({
      ...c,
      items: c.items.map(x =>
        x._id === id ? { ...x, quantity: x.quantity + delta } : x
      ).filter(x => x.quantity > 0)
    }));
  }

  async function place() {
    setError('');

    if (!cart?.shopId || !items.length) {
      setError('Your cart is empty. Add an item before placing an order.');
      return;
    }

    setBusy(true);
    try {
      const r = await api.post('/orders', {
        shopId: cart.shopId,
        items: items.map(x => ({
          menuItemId: x._id,
          quantity: Number(x.quantity)
        }))
      });
      setCart(null);
      nav(`/orders/${r.data._id}`, { state: { justPlaced: true } });
    } catch (e) {
      const data = e.response?.data;
      setError(
        data?.error
          ? `${data.message || 'Order failed.'} (${data.error}${data.code ? ` · ${data.code}` : ''})`
          : data?.message ||
            (e.response
              ? `Checkout failed (HTTP ${e.response.status}).`
              : e.message === 'Network Error'
                ? 'Cannot reach the server. Check that the backend is running.'
                : `Checkout failed: ${e.message}`)
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Navbar />
      <main className="container page-pad">
        <h1 className="page-title">
          <ShoppingCart /> Your Cart ({items.reduce((a, x) => a + x.quantity, 0)} Items)
        </h1>

        {!items.length ? (
          <div className="empty large">
            Your cart is empty. <Link to="/">Browse canteen shops</Link>
          </div>
        ) : (
          <div className="cart-layout">
            <div className="cart-items">
              <p className="muted">Ordering from <b>{cart.shopName}</b></p>
              {items.map(x => (
                <div className="cart-row" key={x._id}>
                  <img src={getDishImage(cart.shopName, x.name)} alt={x.name}
                    loading="lazy"
                    onError={e => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = fallbackFoodImage(x.name);
                    }}
                  />
                  <div className="cart-product">
                    <b>{x.name}</b>
                    <small>{cart.shopName}</small>
                    <div className="qty">
                      <button onClick={() => update(x._id, -1)}><Minus size={14} /></button>
                      <b>{x.quantity}</b>
                      <button onClick={() => update(x._id, 1)}><Plus size={14} /></button>
                    </div>
                  </div>
                  <strong>{money(x.price * x.quantity)}</strong>
                  <button className="icon-btn danger"
                    onClick={() => setCart(c => ({
                      ...c, items: c.items.filter(i => i._id !== x._id)
                    }))}>
                    <Trash2 size={17} />
                  </button>
                </div>
              ))}
            </div>

            <aside className="summary">
              <h2>Order Review</h2>
              <div className="sum-line">
                <span>Items ({items.reduce((a, x) => a + x.quantity, 0)})</span>
                <b>{money(total)}</b>
              </div>
              <div className="sum-line"><span>Discount</span><b>₹0</b></div>
              <div className="sum-line total"><span>Total</span><b>{money(total)}</b></div>
              <p className="muted tiny">Payment method: Cash at Pickup</p>
              {error && <div className="error">{error}</div>}
              <button className="btn primary full" onClick={place} disabled={busy}>
                {busy ? 'Placing order...' : 'Place Order'} <ArrowRight size={17} />
              </button>
            </aside>
          </div>
        )}
      </main>
      <Footer />
    </>
  );
}

function Orders() {
  const [orders, setOrders] = useState([]);
  const [message, setMessage] = useState('');
  const [busyId, setBusyId] = useState('');

  async function loadOrders() {
    try {
      const r = await api.get('/orders/mine');
      setOrders(r.data);
    } catch (e) {
      setMessage(e.response?.data?.message || 'Unable to load orders.');
    }
  }

  useEffect(() => {
    loadOrders();
  }, []);

  async function cancelOrder(id) {
    if (!window.confirm('Are you sure you want to cancel this order?')) {
      return;
    }

    setBusyId(id);
    setMessage('');

    try {
      await api.patch(`/orders/${id}/cancel`);
      setMessage('Your order has been cancelled successfully.');
      await loadOrders();
    } catch (e) {
      setMessage(e.response?.data?.message || 'Unable to cancel order.');
    } finally {
      setBusyId('');
    }
  }

  return (
    <>
      <Navbar />
      <main className="container page-pad">
        <h1 className="page-title"><ClipboardList /> My Orders</h1>

        {message && <p className="notice">{message}</p>}

        {orders.length ? (
          <div className="orders-list">
            {orders.map(o => (
              <div className="order-card" key={o._id}>
                <Link
                  to={`/orders/${o._id}`}
                  style={{ flex: 1, color: 'inherit', textDecoration: 'none' }}
                >
                  <div>
                    <b>{o.shopId?.name || 'Canteen'}</b>
                    <small>{o.token} · {new Date(o.createdAt).toLocaleString()}</small>
                  </div>
                </Link>

                <span className={`pill ${o.status === 'Ready for Pickup' ? 'ready' : ''}`}>
                  {o.status}
                </span>

                <strong>{money(o.total)}</strong>

                {o.status === 'Pending' && (
                  <button
                    className="btn mini"
                    style={{ background: '#dc3545', color: '#fff' }}
                    disabled={busyId === o._id}
                    onClick={() => cancelOrder(o._id)}
                  >
                    {busyId === o._id ? 'Cancelling...' : 'Cancel Order'}
                  </button>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="empty large">
            No orders yet. <Link to="/">Explore shops</Link>
          </div>
        )}
      </main>
      <Footer />
    </>
  );
}

/* =========================================
   ORDER CHAT
========================================= */

function OrderChat({ orderId, defaultOpen = false }) {
  const { user } = useAuth();
  const [open, setOpen] = useState(defaultOpen);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  async function loadMessages(showLoader = false) {
    if (showLoader) setLoading(true);

    try {
      // CORRECT BACKEND ROUTE
      const r = await api.get(`/messages/${orderId}`);

      const list = Array.isArray(r.data)
        ? r.data
        : r.data?.messages || [];

      setMessages(list);
      setError('');
    } catch (e) {
      setError(e.response?.data?.message || 'Unable to load messages.');
    } finally {
      if (showLoader) setLoading(false);
    }
  }

  useEffect(() => {
    if (!open || !orderId) return;

    loadMessages(true);

    const timer = setInterval(() => {
      loadMessages(false);
    }, 5000);

    return () => clearInterval(timer);
  }, [orderId, open]);

  async function sendMessage(e) {
    e.preventDefault();

    const text = draft.trim();
    if (!text || sending) return;

    setSending(true);
    setError('');

    try {
      // CORRECT BACKEND ROUTE
      await api.post(`/messages/${orderId}`, {
        message: text
      });

      setDraft('');
      await loadMessages(false);
    } catch (e) {
      setError(e.response?.data?.message || 'Message could not be sent.');
    } finally {
      setSending(false);
    }
  }

  function senderName(msg) {
    if (msg.senderId && typeof msg.senderId === 'object') {
      return msg.senderId.name || 'User';
    }

    if (msg.senderRole === 'student') return 'Student';
    if (msg.senderRole === 'staff') return 'Canteen Staff';
    if (msg.senderRole === 'admin') return 'Admin';

    return 'User';
  }

  function isMine(msg) {
    const senderId = msg.senderId?._id || msg.senderId;
    return String(senderId) === String(user?._id);
  }

  function formatTime(value) {
    if (!value) return '';

    return new Date(value).toLocaleString([], {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  return (
    <section className="order-chat">
      <button
        type="button"
        className="chat-toggle"
        onClick={() => setOpen(value => !value)}
      >
        <span>
          <MessageCircle size={18} />
          Order Messages
          {messages.length > 0 && (
            <small>{messages.length}</small>
          )}
        </span>
        <span>{open ? '−' : '+'}</span>
      </button>

      {open && (
        <div className="chat-panel">
          <div className="chat-heading">
            <div>
              <b>Order Conversation</b>
              <small>Messages related to this order only</small>
            </div>
            <button
              type="button"
              className="chat-refresh"
              onClick={() => loadMessages(true)}
              title="Refresh messages"
            >
              ↻
            </button>
          </div>

          <div className="chat-messages">
            {loading ? (
              <p className="chat-empty">Loading messages...</p>
            ) : messages.length === 0 ? (
              <p className="chat-empty">
                No messages yet. Start the conversation.
              </p>
            ) : (
              messages.map((msg, index) => {
                const mine = isMine(msg);
                const event = msg.messageType && msg.messageType !== 'text';

                return (
                  <div
                    key={msg._id || index}
                    className={`chat-message ${mine ? 'mine' : 'theirs'} ${event ? 'system-event' : ''}`}
                  >
                    <div className="chat-bubble">
                      {!mine && (
                        <b className="chat-sender">{senderName(msg)}</b>
                      )}

                      <p>{msg.message}</p>

                      <div className="chat-meta">
                        <time>{formatTime(msg.createdAt)}</time>
                        {mine && (
                          <span className="chat-read">
                            {msg.isRead ? '✓✓ Read' : '✓ Sent'}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {error && <p className="chat-error">{error}</p>}

          <form className="chat-form" onSubmit={sendMessage}>
            <input
              type="text"
              value={draft}
              onChange={e => setDraft(e.target.value)}
              placeholder="Type your message..."
              maxLength={1000}
              disabled={sending}
            />
            <button
              type="submit"
              disabled={sending || !draft.trim()}
              title="Send message"
            >
              <Send size={17} />
              <span>{sending ? 'Sending...' : 'Send'}</span>
            </button>
          </form>
          <small className="chat-hint">
            Messages refresh automatically.
          </small>
        </div>
      )}
    </section>
  );
}

function TrackOrder() {
  const { id } = useParams();
  const [order, setOrder] = useState(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [cancelling, setCancelling] = useState(false);

  useEffect(() => {
    const load = () => api.get(`/orders/${id}`)
      .then(r => setOrder(r.data))
      .catch(e => setError(e.response?.data?.message || 'Unable to load order'));

    load();
    const t = setInterval(load, 7000);
    return () => clearInterval(t);
  }, [id]);

  async function cancelOrder() {
    if (!window.confirm('Are you sure you want to cancel this order?')) {
      return;
    }

    setCancelling(true);
    setMessage('');
    setError('');

    try {
      await api.patch(`/orders/${id}/cancel`);
      const r = await api.get(`/orders/${id}`);
      setOrder(r.data);
      setMessage('Your order has been cancelled successfully.');
    } catch (e) {
      setError(e.response?.data?.message || 'Unable to cancel order.');
    } finally {
      setCancelling(false);
    }
  }

  const steps = ['Pending', 'Accepted', 'Preparing', 'Ready for Pickup', 'Completed'];
  const status = order?.status;
  const index = steps.indexOf(status);

  return (
    <>
      <Navbar />
      <main className="container page-pad">
        {order ? (
          <>
            <div className="center-title">
              <span className="success-icon"><CheckCircle /></span>
              <h1>
                {status === 'Ready for Pickup'
                  ? 'Your Order is Ready for Pickup!'
                  : status === 'Cancelled'
                    ? 'Order Cancelled'
                    : 'Order Status'}
              </h1>
              <p className="muted">
                {status === 'Ready for Pickup'
                  ? `Please collect your order from ${order.shopId?.name} counter and show your token.`
                  : status === 'Cancelled'
                    ? 'This order has been cancelled.'
                    : 'Your order status refreshes automatically.'}
              </p>
            </div>

            <div className="token-card">
              <small>ORDER TOKEN</small>
              <strong>{order.token}</strong>
            </div>

            {status !== 'Cancelled' && (
              <div className="timeline">
                {steps.filter(s => s !== 'Accepted').map(s => {
                  const realIndex = steps.indexOf(s);
                  return (
                    <div
                      className={`timeline-step ${realIndex < index ? 'done' : realIndex === index ? 'current' : ''}`}
                      key={s}
                    >
                      <span>
                        {realIndex < index
                          ? <CheckCircle size={18} />
                          : realIndex === index ? '●' : '○'}
                      </span>
                      <b>{s === 'Pending' ? 'Order Placed' : s}</b>
                      <small>
                        {order.statusTimes?.[s]
                          ? new Date(order.statusTimes[s]).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit'
                            })
                          : ''}
                      </small>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="summary order-summary">
              <h2>Order Summary</h2>

              <div className="sum-line">
                <span>Shop</span>
                <b>{order.shopId?.name}</b>
              </div>

              <div className="sum-line">
                <span>Items</span>
                <b>{order.items.map(x => `${x.name} ×${x.quantity}`).join(', ')}</b>
              </div>

              <div className="sum-line total">
                <span>Total</span>
                <b>{money(order.total)}</b>
              </div>

              <span className={`pill ${status === 'Ready for Pickup' ? 'ready' : ''}`}>
                {status}
              </span>

              {order.rejectionReason && (
                <p className="error">{order.rejectionReason}</p>
              )}

              {message && <p className="notice">{message}</p>}
              {error && <p className="error">{error}</p>}

              {status === 'Pending' && (
                <button
                  className="btn full"
                  style={{ background: '#dc3545', color: '#fff', marginTop: '16px' }}
                  onClick={cancelOrder}
                  disabled={cancelling}
                >
                  {cancelling ? 'Cancelling...' : 'Cancel Order'}
                </button>
              )}
            </div>

            <OrderChat orderId={id} defaultOpen />
          </>
        ) : (
          <div className="empty">{error || 'Loading order...'}</div>
        )}
      </main>
      <Footer />
    </>
  );
}

function Dashboard() {
  const { user } = useAuth();

  if (user.role === 'student') {
    return (
      <>
        <Navbar />
        <main className="container page-pad">
          <h1 className="page-title"><LayoutDashboard /> Hello, {user.name}</h1>
          <p className="muted">Your campus food, just a click away.</p>
          <Link className="btn primary" to="/">Explore Canteens</Link>
          {' '}
          <Link className="btn secondary" to="/orders">View My Orders</Link>
        </main>
        <Footer />
      </>
    );
  }

  return <Management />;
}

function Management() {
  const { user } = useAuth();
  const [orders, setOrders] = useState([]);
  const [shops, setShops] = useState([]);
  const [message, setMessage] = useState('');
  const [menu, setMenu] = useState([]);
  const [form, setForm] = useState({
    name: '', description: '', category: 'Snacks', price: '', image: ''
  });

  const shopId = user.shopId?._id || user.shopId;

  async function load() {
    try {
      const [o, s] = await Promise.all([
        api.get('/orders/staff'),
        api.get('/shops')
      ]);
      setOrders(o.data);
      setShops(s.data);

      if (user.role === 'staff' && shopId) {
        const m = await api.get(`/menu/${shopId}`);
        setMenu(m.data);
      }
    } catch (e) {
      setMessage(e.response?.data?.message || 'Could not load management data.');
    }
  }

  useEffect(() => {
    load();
    const timer = setInterval(load, 10000);
    return () => clearInterval(timer);
  }, []);

  async function status(id, next) {
    try {
      await api.patch(`/orders/${id}/status`, { status: next });
      setMessage('Order updated.');
      load();
    } catch (e) {
      setMessage(e.response?.data?.message || 'Update failed.');
    }
  }

  async function addItem(e) {
    e.preventDefault();
    try {
      await api.post('/menu', { ...form, price: Number(form.price), shopId });
      setForm({ name: '', description: '', category: 'Snacks', price: '', image: '' });
      setMessage('Menu item added.');
      load();
    } catch (e) {
      setMessage(e.response?.data?.message || 'Could not add item.');
    }
  }

  async function toggle(item) {
    try {
      await api.patch(`/menu/item/${item._id}`, {
        isAvailable: !item.isAvailable
      });
      load();
    } catch (e) {
      setMessage(e.response?.data?.message || 'Could not update menu item.');
    }
  }

  return (
    <>
      <Navbar />
      <main className="container page-pad">
        <span className="eyebrow orange">{user.role.toUpperCase()} PANEL</span>
        <h1 className="page-title">
          <LayoutDashboard /> {user.role === 'admin' ? 'Administration' : 'Shop Management'}
        </h1>

        {message && <p className="notice">{message}</p>}

        <section className="section">
          <h2>Orders ({orders.length})</h2>

          {orders.length === 0 ? (
            <div className="empty">No orders available right now.</div>
          ) : (
            orders.map(o => (
              <div className="manage-order-wrap" key={o._id}>
                <div className="manage-row">
                  <div>
                    <b>{o.token} · {o.shopId?.name}</b>
                    <small>{o.studentId?.name} · {o.items.map(i => `${i.name} ×${i.quantity}`).join(', ')}</small>
                    <small>{money(o.total)} · {o.status}</small>
                  </div>

                  <div className="manage-actions">
                    {({
                      Pending: ['Accepted', 'Cancelled'],
                      Accepted: ['Preparing', 'Cancelled'],
                      Preparing: ['Ready for Pickup', 'Cancelled'],
                      'Ready for Pickup': ['Completed']
                    }[o.status] || []).map(s => (
                      <button
                        className="btn mini"
                        key={s}
                        onClick={() => status(o._id, s)}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>

                <OrderChat orderId={o._id} />
              </div>
            ))
          )}
        </section>

        {user.role === 'staff' && (
          <section className="section">
            <h2>Menu Management</h2>
            <form className="inline-form" onSubmit={addItem}>
              {Object.entries(form).map(([k, v]) => (
                <input key={k} required={['name', 'price'].includes(k)}
                  placeholder={k} value={v}
                  onChange={e => setForm({ ...form, [k]: e.target.value })} />
              ))}
              <button className="btn primary">Add Item</button>
            </form>

            {menu.map(i => (
              <div className="manage-row" key={i._id}>
                <b>{i.name} · {money(i.price)}</b>
                <button className="btn mini" onClick={() => toggle(i)}>
                  {i.isAvailable ? 'Set unavailable' : 'Set available'}
                </button>
              </div>
            ))}
          </section>
        )}

        {user.role === 'admin' && (
          <section className="section">
            <h2>Shops</h2>
            {shops.map(s => (
              <div className="manage-row" key={s._id}>
                <b>{s.name}</b>
                <span>{s.isOpen ? 'Open' : 'Closed'}</span>
              </div>
            ))}
            <p className="muted">
              Admin user and shop assignment APIs are available for administration tools.
              Assign staff roles and shop IDs securely through the admin API or database.
            </p>
          </section>
        )}
      </main>
      <Footer />
    </>
  );
}

function Footer() {
  return (
    <footer className="footer">
      <b>Smart Canteen</b>
      <span>Department of Computer Science & Engineering · ITM Gwalior</span>
      <small>© {new Date().getFullYear()} Smart Canteen. Pickup only.</small>
    </footer>
  );
}

export default App;
