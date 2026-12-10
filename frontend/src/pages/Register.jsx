import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../services/api";
import AuthLayout from "../components/AuthLayout";

const Register = () => {
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const handleSubmit = async (event) => {
    event.preventDefault(); setError(""); setLoading(true);
    try { await api.post("/auth/register", { username: username.trim().replace(/^@/, ""), email, password }); navigate("/login", { replace: true }); }
    catch (requestError) { setError(requestError.response?.data?.message || "Account creation failed. Try again."); }
    finally { setLoading(false); }
  };
  const passwordChecks = [
    { label: "8+ characters", passed: password.length >= 8 },
    { label: "A number", passed: /\d/.test(password) },
    { label: "An uppercase letter", passed: /[A-Z]/.test(password) },
    { label: "A lowercase letter", passed: /[a-z]/.test(password) },
    { label: "A symbol", passed: /[^A-Za-z0-9]/.test(password) },
  ];
  const strength = Math.min(4, Math.ceil(passwordChecks.filter((check) => check.passed).length * 4 / passwordChecks.length));

  return (
    <AuthLayout title="Create account" subtitle="Join the conversation and share your story.">
      <form className="auth-form" onSubmit={handleSubmit}>
        <div className="auth-field">
          <label htmlFor="signup-username">Username</label>
          <div className="auth-input-wrap">
            <input id="signup-username" type="text" minLength={3} maxLength={31} pattern="@?[a-zA-Z0-9._]{3,30}" autoComplete="username" required aria-invalid="false" aria-describedby="signup-username-error signup-username-help" onInvalid={(event) => event.currentTarget.setAttribute("aria-invalid", "true")} onInput={(event) => event.currentTarget.setAttribute("aria-invalid", String(!event.currentTarget.validity.valid))} value={username} onChange={(event) => setUsername(event.target.value)} />
          </div>
          <small className="auth-field-error" id="signup-username-error">Use 3 to 30 letters, numbers, dots, or underscores.</small>
          <small className="auth-field-help" id="signup-username-help">You may include a leading @; it will be removed from your username.</small>
        </div>

        <div className="auth-field">
          <label htmlFor="signup-email">Email</label>
          <div className="auth-input-wrap">
            <input id="signup-email" type="text" inputMode="email" autoCapitalize="none" autoComplete="email" spellCheck={false} maxLength={254} required aria-invalid="false" aria-describedby="signup-email-error" onInvalid={(event) => event.currentTarget.setAttribute("aria-invalid", "true")} onInput={(event) => event.currentTarget.setAttribute("aria-invalid", String(!event.currentTarget.validity.valid))} value={email} onChange={(event) => setEmail(event.target.value)} />
          </div>
          <small className="auth-field-error" id="signup-email-error">Enter your email address.</small>
        </div>

        <div className="auth-field">
          <label htmlFor="signup-password">Password</label>
          <div className="auth-input-wrap auth-password-wrap">
            <input id="signup-password" type={passwordVisible ? "text" : "password"} minLength={8} maxLength={128} autoComplete="new-password" required aria-invalid="false" aria-describedby="signup-password-error signup-password-meter" onInvalid={(event) => event.currentTarget.setAttribute("aria-invalid", "true")} onInput={(event) => event.currentTarget.setAttribute("aria-invalid", String(!event.currentTarget.validity.valid))} value={password} onChange={(event) => setPassword(event.target.value)} />
            <button className="auth-password-toggle" type="button" aria-pressed={passwordVisible} aria-controls="signup-password" onClick={() => setPasswordVisible((visible) => !visible)}>{passwordVisible ? "Hide" : "Show"}</button>
          </div>
          <small className="auth-field-error" id="signup-password-error">Use at least 8 characters.</small>
          <div className="password-meter" id="signup-password-meter" aria-label={`Password strength: ${strength} out of 4`}>
            <div className="password-meter-heading"><span>Password strength</span><span>{strength === 4 ? "Strong" : strength >= 2 ? "Getting there" : password ? "Keep going" : ""}</span></div>
            <div className="password-meter-bars" aria-hidden="true">{[1, 2, 3, 4].map((bar) => <span key={bar} className={strength >= bar ? "is-filled" : ""} />)}</div>
            <ul className="password-checklist">{passwordChecks.map((check) => <li key={check.label} className={check.passed ? "is-passed" : ""}><span aria-hidden="true">{check.passed ? "✓" : "○"}</span>{check.label}</li>)}</ul>
          </div>
        </div>

        <div className="auth-alert-slot">{error && <div className="auth-alert" key={error} role="alert"><svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" /><path d="M12 7v6m0 4h.01" /></svg><p>{error}</p></div>}</div>
        <button className="primary-button auth-primary-button" type="submit" disabled={loading} aria-busy={loading}>
          {loading && <span className="auth-spinner" aria-hidden="true" />}
          <span>{loading ? "Creating account…" : "Create account"}</span>
        </button>
      </form>
      <div className="auth-footer"><p>Already have an account? <Link to="/login">Sign in</Link></p></div>
    </AuthLayout>
  );
};
export default Register;
