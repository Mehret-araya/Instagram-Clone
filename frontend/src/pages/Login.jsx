import { useContext, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../services/api";
import { AuthContext } from "../context/AuthContextValue";
import { normalizeLoginIdentifier } from "../utils/authInput";

const Login = () => {
  const navigate = useNavigate();
  const { login } = useContext(AuthContext);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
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
  return <main className="auth-page"><section className="auth-card"><Link to="/" className="brand">Instagram</Link><h1>Sign in</h1><form onSubmit={handleSubmit}><label>Email or username<input type="text" autoCapitalize="none" autoComplete="username" spellCheck={false} required value={email} onChange={(event) => setEmail(event.target.value)} /></label><label>Password<input type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} /></label>{error && <p className="form-error" role="alert">{error}</p>}<button className="primary-button" disabled={loading}>{loading ? "Signing in…" : "Sign in"}</button></form><p><Link to="/forgot-password">Forgot password?</Link></p><p>New here? <Link to="/register">Create an account</Link></p></section></main>;
};
export default Login;
