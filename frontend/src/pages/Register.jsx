import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../services/api";

const Register = () => {
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const handleSubmit = async (event) => {
    event.preventDefault(); setError(""); setLoading(true);
    try { await api.post("/auth/register", { username, email, password }); navigate("/login", { replace: true }); }
    catch (requestError) { setError(requestError.response?.data?.message || "Account creation failed. Try again."); }
    finally { setLoading(false); }
  };
  return <main className="auth-page"><section className="auth-card"><Link to="/" className="brand">Instagram</Link><h1>Create account</h1><form onSubmit={handleSubmit}><label>Username<input type="text" minLength={3} maxLength={30} pattern="[a-zA-Z0-9._]+" autoComplete="username" required value={username} onChange={(event) => setUsername(event.target.value)} /></label><label>Email<input type="email" maxLength={254} autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} /></label><label>Password<input type="password" minLength={8} maxLength={128} autoComplete="new-password" required value={password} onChange={(event) => setPassword(event.target.value)} /></label>{error && <p className="form-error" role="alert">{error}</p>}<button className="primary-button" disabled={loading}>{loading ? "Creating account…" : "Create account"}</button></form><p>Already have an account? <Link to="/login">Sign in</Link></p></section></main>;
};
export default Register;
