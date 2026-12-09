import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import api from "../services/api";

const ResetPassword = () => {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const submit = async (event) => {
    event.preventDefault(); setError("");
    if (password !== confirm) { setError("Passwords do not match."); return; }
    setLoading(true);
    try { await api.post("/auth/reset-password", { token: params.get("token"), password }); navigate("/login", { replace: true }); }
    catch (requestError) { setError(requestError.response?.data?.message || "Reset link is invalid or expired."); }
    finally { setLoading(false); }
  };
  return <main className="auth-page"><section className="auth-card"><h1>Choose a new password</h1><form onSubmit={submit}><label>New password<input type="password" required minLength={8} maxLength={128} autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} /></label><label>Confirm password<input type="password" required minLength={8} maxLength={128} autoComplete="new-password" value={confirm} onChange={(event) => setConfirm(event.target.value)} /></label>{error && <p role="alert" className="form-error">{error}</p>}<button className="primary-button" disabled={loading}>{loading ? "Updating…" : "Update password"}</button></form><Link to="/login">Back to login</Link></section></main>;
};
export default ResetPassword;
