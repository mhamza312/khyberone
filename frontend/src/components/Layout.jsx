import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext.jsx';
import { api } from '../api.js';
import { PORTAL_NAME } from '../constants.js';

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);

  useEffect(() => { setOpen(false); window.scrollTo(0, 0); }, [location.pathname]);

  useEffect(() => {
    if (!user) { setUnread(0); return undefined; }
    let stop = false;
    const load = () => api('/api/notifications').then((d) => { if (!stop) setUnread(d.unread); }).catch(() => {});
    load();
    const timer = setInterval(load, 30000);
    window.addEventListener('notifications:changed', load);
    return () => { stop = true; clearInterval(timer); window.removeEventListener('notifications:changed', load); };
  }, [user]);

  const doLogout = () => { logout(); setOpen(false); navigate('/'); };
  const isAdmin = user && user.role === 'admin';

  return (
    <>
      <header className="nav">
        <div className="container nav-inner">
          <Link to="/" className="brand">{PORTAL_NAME}</Link>
          <button className="menu-btn" aria-label="Toggle menu" aria-expanded={open} onClick={() => setOpen(!open)}>
            <span /><span /><span />
          </button>
          <nav className={open ? 'open' : ''}>
            <NavLink to="/services">Services</NavLink>
            {user && !isAdmin && <NavLink to="/dashboard">Dashboard</NavLink>}
            {user && !isAdmin && <NavLink to="/applications">Applications</NavLink>}
            <NavLink to={user && !isAdmin ? '/complaints' : '/complaints/new'} end={!user || isAdmin}>Complaints</NavLink>
            <NavLink to="/track">Track</NavLink>
            {isAdmin && <NavLink to="/admin" end>Overview</NavLink>}
            {isAdmin && <NavLink to="/admin/applications">Applications</NavLink>}
            {isAdmin && <NavLink to="/admin/identities">Identities</NavLink>}
            {isAdmin && <NavLink to="/admin/complaints">Complaint desk</NavLink>}
            {isAdmin && <NavLink to="/admin/users">Users</NavLink>}
            {user && (
              <NavLink to="/notifications">
                Notifications{unread > 0 && <span className="pill">{unread}</span>}
              </NavLink>
            )}
            {user && <NavLink to="/profile">Profile</NavLink>}
            {user
              ? <button className="link-btn" onClick={doLogout}>Sign out</button>
              : <><NavLink to="/login">Sign in</NavLink><NavLink to="/register" className="btn small">Register</NavLink></>}
          </nav>
        </div>
      </header>
      <main className="container"><Outlet /></main>
      <footer className="footer">
        <div className="container footer-inner">
          <nav aria-label="Footer">
            <Link to="/services">Services</Link>
            <Link to="/complaints/new">File a complaint</Link>
            <Link to="/track">Track a request</Link>
            {!user && <Link to="/login">Sign in</Link>}
            {!user && <Link to="/admin/login">Staff sign in</Link>}
          </nav>
          <span>&copy; {new Date().getFullYear()}</span>
        </div>
      </footer>
    </>
  );
}
