import { useContext, useEffect, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { AuthContext } from "../context/AuthContextValue";
import socket from "../services/socket";
import api from "../services/api";

const AppNavigation = () => {
  const { user, logout } = useContext(AuthContext);
  const userId = user?._id || user?.id;
  const navigate = useNavigate();
  const [dark, setDark] = useState(() => localStorage.getItem("theme") === "dark");
  const [unread, setUnread] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    localStorage.setItem("theme", dark ? "dark" : "light");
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
  const items = [["Home", "/"], ["Explore", "/explore"], ["Create", "/create"], ["Stories", "/stories"], ["Messages", "/messages"], ["Saved", "/saved"], [`Notifications${unread ? ` (${unread})` : ""}`, "/notifications"], ["Profile", `/profile/${id}`]];

  const signOut = () => {
    logout();
    navigate("/login", { replace: true });
  };

  return (
    <aside className="app-navigation">
      <Link to="/" className="brand">Insta<span>gram</span></Link>
      <nav aria-label="Main navigation">
        {items.map(([label, path]) => <NavLink end={path === "/"} key={label} to={path} className={({ isActive }) => `nav-link${isActive ? " active" : ""}`}>{label}</NavLink>)}
      </nav>
      <div className="nav-bottom">
        <button type="button" className="nav-link" onClick={() => setDark((value) => !value)}>{dark ? "Light appearance" : "Dark appearance"}</button>
        <button type="button" className="nav-link" onClick={() => navigate("/edit-profile")}>Settings</button>
        <button type="button" className="nav-link" onClick={signOut}>Log out</button>
      </div>
      <div className="mobile-menu">
        <button type="button" className="nav-link" aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)}>More</button>
        {menuOpen && <div className="mobile-menu-popover"><button type="button" onClick={() => setDark((value) => !value)}>{dark ? "Light appearance" : "Dark appearance"}</button><button type="button" onClick={() => { setMenuOpen(false); navigate("/edit-profile"); }}>Settings</button><button type="button" onClick={signOut}>Log out</button></div>}
      </div>
    </aside>
  );
};

export default AppNavigation;
