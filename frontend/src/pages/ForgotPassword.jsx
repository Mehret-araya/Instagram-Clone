import { useState } from "react";
import { Link } from "react-router-dom";
import api from "../services/api";

const ForgotPassword = () => {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const submit = async (event) => {
    event.preventDefault(); setLoading(true); setError(""); setMessage("");
    try { const { data } = await api.post("/auth/forgot-password", { email }); setMessage(data.message); }
    catch (requestError) { setError(requestError.response?.data?.message || "Could not request a reset link."); }
    finally { setLoading(false); }
  };
  return <main className="auth-page"><section className="auth-card"><h1>Reset password</h1><p>Enter the email address for your account.</p><form onSubmit={submit}><label>Email<input type="email" required autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} /></label>{message && <p role="status">{message}</p>}{error && <p role="alert" className="form-error">{error}</p>}<button className="primary-button" disabled={loading}>{loading ? "Sending…" : "Send reset link"}</button></form><Link to="/login">Back to login</Link></section></main>;
};
export default ForgotPassword;
