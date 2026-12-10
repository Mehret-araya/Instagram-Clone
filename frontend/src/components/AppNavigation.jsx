import { useContext, useEffect, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { AuthContext } from "../context/AuthContextValue";
import socket from "../services/socket";
import api from "../services/api";

const iconPaths = {
  Home: <><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" /></>,
  Explore: <><circle cx="11" cy="11" r="8" /><path d="m16.7 16.7 4.3 4.3M14.5 7.5l-2 5-5 2 2-5z" /></>,
  Create: <><rect x="3" y="3" width="18" height="18" rx="5" /><path d="M12 8v8M8 12h8" /></>,
  Stories: <><rect x="3" y="3" width="18" height="18" rx="6" /><circle cx="12" cy="12" r="4" /><path d="M17.5 6.5h.01" /></>,
  Messages: <><path d="M20 11.5a7.5 7.5 0 0 1-8 7.5 8.7 8.7 0 0 1-4-.9L3 20l1.7-4A7.1 7.1 0 0 1 4 12c0-4.4 3.6-8 8-8s8 3.2 8 7.5Z" /><path d="M8 12h.01M12 12h.01M16 12h.01" /></>,
  Saved: <><path d="M6 4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17l-6-4-6 4z" /></>,
  Notifications: <><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" /></>,
  Profile: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
  Settings: <><circle cx="12" cy="12" r="3" /><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.7a8 8 0 0 1-1.6.9l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.6-.9l-1.7.7-1.4-2.4 1.4-1.1a7 7 0 0 1 0-1.9l-1.4-1.1 1.4-2.4 1.7.7a8 8 0 0 1 1.6-.9l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.6.9l1.7-.7 1.4 2.4-1.4 1.1a7 7 0 0 1-.1 1.8Z" transform="translate(-1 -1)" /></>,
  Logout: <><path d="M10 17l5-5-5-5M15 12H3" /><path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6" /></>,
  Lock: <><rect x="5" y="10" width="14" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></>,
};

const NavIcon = ({ name, size = 22 }) => <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{iconPaths[name]}</svg>;

const AppNavigation = () => {
  const { user, logout } = useContext(AuthContext);
  const userId = user?._id || user?.id;
  const navigate = useNavigate();
  const [dark, setDark] = useState(() => {
    try {
      const saved = localStorage.getItem("theme");
      if (saved === "dark" || saved === "light") return saved === "dark";
    } catch { /* Use system preference when storage is unavailable. */ }
    return typeof window !== "undefined" && window.matchMedia?.("(prefers-color-scheme: dark)").matches;
  });
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = dark ? "dark" : "light";
    try { localStorage.setItem("theme", dark ? "dark" : "light"); } catch { /* Theme remains active for this session. */ }
  }, [dark]);

  useEffect(() => {
    const onNotification = () => setUnread((count) => count + 1);
    const onRead = () => setUnread((count) => Math.max(0, count - 1));
    const onCount = (event) => setUnread(event.detail || 0);
    if (userId) api.get("/notifications?page=1&limit=1").then(({ data }) => setUnread(data.unreadCount || 0)).catch(() => {});
    socket.on("newNotification", onNotification);
    window.addEventListener("notification-read", onRead);
    window.addEventListener("notification-count", onCount);
    return () => { socket.off("newNotification", onNotification); window.removeEventListener("notification-read", onRead); window.removeEventListener("notification-count", onCount); };
  }, [userId]);

  if (!user) return null;
  const id = user._id || user.id;
  const items = [
    { name: "Home", path: "/" }, { name: "Explore", path: "/explore" }, { name: "Create", path: "/create" },
    { name: "Stories", path: "/stories" }, { name: "Messages", path: "/messages" }, { name: "Saved", path: "/saved" },
    { name: "Notifications", path: "/notifications", count: unread }, { name: "Profile", path: `/profile/${id}` },
  ];
  const mobileItems = items.filter(({ name }) => ["Home", "Explore", "Create", "Messages", "Profile"].includes(name));
  const signOut = () => { logout(); navigate("/login", { replace: true }); };
  const themeToggle = (className = "") => <button type="button" className={`theme-switch ${className}`} role="switch" aria-checked={dark} aria-label="Dark appearance" onClick={() => setDark((value) => !value)}><span className="theme-switch-track"><span className="theme-switch-thumb" /></span><span className="nav-label">Dark appearance</span></button>;

  return (
    <aside className="app-navigation">
      <Link to="/" className="brand" aria-label="Instagram home"><span className="brand-full">Instagram</span><span className="brand-compact" aria-hidden="true">Insta</span></Link>
      <nav className="desktop-nav" aria-label="Main navigation">
        {items.map(({ name, path, count }) => <NavLink end={path === "/"} key={name} to={path} aria-label={count ? `${name}, ${count} unread` : name} className={({ isActive }) => `nav-link${isActive ? " active" : ""}`}><NavIcon name={name} /><span className="nav-label">{name}{count > 0 ? ` (${count})` : ""}</span>{count > 0 && <span className="nav-count" aria-hidden="true">{count > 9 ? "9+" : count}</span>}</NavLink>)}
      </nav>
      <div className="nav-bottom"><div className="nav-bottom-divider" />{themeToggle()}<Link to="/edit-profile" className="nav-link" aria-label="Settings"><NavIcon name="Settings" /><span className="nav-label">Settings</span></Link><button type="button" className="nav-link" onClick={signOut}><NavIcon name="Logout" /><span className="nav-label">Log out</span></button></div>
      <div className="mobile-topbar"><Link to="/" className="brand" aria-label="Instagram home">Instagram</Link>{themeToggle("mobile-theme-switch")}</div>
      <nav className="mobile-tabbar" aria-label="Main navigation">
        {mobileItems.map(({ name, path }) => <NavLink end={path === "/"} key={name} to={path} aria-label={name} className={({ isActive }) => `mobile-nav-link${isActive ? " active" : ""}`}><NavIcon name={name} size={23} /><span className="mobile-nav-label">{name}</span></NavLink>)}
      </nav>
    </aside>
  );
};

export default AppNavigation;
