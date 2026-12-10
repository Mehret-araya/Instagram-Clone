import { Link } from "react-router-dom";
import useAppearance from "../context/useAppearance";

const AuthLayout = ({ title, subtitle, children }) => {
  const { dark, toggleAppearance } = useAppearance();

  return (
    <main className="auth-page">
      <button
        className="auth-theme-toggle"
        type="button"
        aria-label={dark ? "Switch to light appearance" : "Switch to dark appearance"}
        aria-pressed={dark}
        onClick={toggleAppearance}
      >
        {dark ? <svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" /></svg> : <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M20.8 14.1A8.5 8.5 0 0 1 9.9 3.2 8.6 8.6 0 1 0 20.8 14Z" /></svg>}
      </button>

      <div className="auth-layout">
        <aside className="auth-brand-panel" aria-label="Instagram community">
          <Link to="/" className="auth-panel-wordmark">Instagram</Link>
          <div className="auth-brand-copy">
            <p className="auth-eyebrow">A place for your moments</p>
            <h2>Share the moments that matter.</h2>
            <p>Find your people, tell your story, and stay close to what inspires you.</p>
          </div>
          <div className="auth-brand-art" aria-hidden="true">
            <div className="auth-art-card auth-art-card--back"><span className="auth-art-photo auth-art-photo--sunset" /><span className="auth-art-line auth-art-line--long" /><span className="auth-art-line" /></div>
            <div className="auth-art-card auth-art-card--front"><span className="auth-art-avatar" /><span className="auth-art-line auth-art-line--long" /><span className="auth-art-photo auth-art-photo--bloom" /><span className="auth-art-line auth-art-line--medium" /></div>
            <span className="auth-art-orb auth-art-orb--one" />
            <span className="auth-art-orb auth-art-orb--two" />
          </div>
          <div className="auth-brand-features"><span>Photos</span><span>Stories</span><span>Messages</span></div>
        </aside>

        <section className="auth-card" aria-labelledby="auth-heading">
          <Link to="/" className="auth-wordmark" aria-label="Instagram home">Instagram</Link>
          <h1 id="auth-heading">{title}</h1>
          {subtitle && <p className="auth-subtitle">{subtitle}</p>}
          {children}
        </section>
      </div>
    </main>
  );
};

export default AuthLayout;
