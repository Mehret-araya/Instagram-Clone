import { useContext, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../services/api";
import { AuthContext } from "../context/AuthContextValue";
import { normalizeLoginIdentifier } from "../utils/authInput";
import AuthLayout from "../components/AuthLayout";

const Login = () => {
  const navigate = useNavigate();
  const { login } = useContext(AuthContext);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const handleSubmit = async (event) => {
    event.preventDefault(); setError(""); setLoading(true);
    try {
      const identifier = normalizeLoginIdentifier(email);
      const { data } = await api.post("/auth/login", { identifier, password });
      localStorage.setItem("token", data.token);
      login(data.user);
      navigate("/", { replace: true });
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Sign in failed. Try again.");
    } finally { setLoading(false); }
  };
  return (
    <AuthLayout title="Sign in" subtitle="Welcome back. Sign in to continue.">
      <form className="auth-form" onSubmit={handleSubmit}>
        <div className="auth-field">
          <label htmlFor="signin-identifier">Email or username</label>
          <div className="auth-input-wrap">
            <input id="signin-identifier" type="text" autoCapitalize="none" autoComplete="username" spellCheck={false} required aria-invalid="false" aria-describedby="signin-identifier-error" onInvalid={(event) => event.currentTarget.setAttribute("aria-invalid", "true")} onInput={(event) => event.currentTarget.setAttribute("aria-invalid", String(!event.currentTarget.validity.valid))} value={email} onChange={(event) => setEmail(event.target.value)} />
          </div>
          <small className="auth-field-error" id="signin-identifier-error">Enter your email or username.</small>
        </div>

        <div className="auth-field">
          <label htmlFor="signin-password">Password</label>
          <div className="auth-input-wrap auth-password-wrap">
            <input id="signin-password" type={passwordVisible ? "text" : "password"} autoComplete="current-password" required aria-invalid="false" aria-describedby="signin-password-error" onInvalid={(event) => event.currentTarget.setAttribute("aria-invalid", "true")} onInput={(event) => event.currentTarget.setAttribute("aria-invalid", String(!event.currentTarget.validity.valid))} value={password} onChange={(event) => setPassword(event.target.value)} />
            <button className="auth-password-toggle" type="button" aria-pressed={passwordVisible} aria-controls="signin-password" onClick={() => setPasswordVisible((visible) => !visible)}>{passwordVisible ? "Hide" : "Show"}</button>
          </div>
          <small className="auth-field-error" id="signin-password-error">Enter your password.</small>
          <div className="auth-forgot-row"><Link to="/forgot-password">Forgot password?</Link></div>
        </div>

        <div className="auth-alert-slot">{error && <div className="auth-alert" key={error} role="alert"><svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" /><path d="M12 7v6m0 4h.01" /></svg><p>{error}</p></div>}</div>
        <button className="primary-button auth-primary-button" type="submit" disabled={loading} aria-busy={loading}>
          {loading && <span className="auth-spinner" aria-hidden="true" />}
          <span>{loading ? "Signing in…" : "Sign in"}</span>
        </button>
      </form>
      <div className="auth-footer"><p>New here? <Link to="/register">Create an account</Link></p></div>
    </AuthLayout>
  );
};
export default Login;
