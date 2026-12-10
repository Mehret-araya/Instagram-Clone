import { useState } from "react";
import { Link } from "react-router-dom";
import api from "../services/api";
import AuthLayout from "../components/AuthLayout";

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
  return (
    <AuthLayout title="Reset password" subtitle="Enter the email address for your account.">
      <form className="auth-form" onSubmit={submit}>
        <div className="auth-field">
          <label htmlFor="forgot-email">Email</label>
          <div className="auth-input-wrap">
            <input id="forgot-email" type="email" required autoComplete="email" aria-invalid="false" aria-describedby="forgot-email-error" onInvalid={(event) => event.currentTarget.setAttribute("aria-invalid", "true")} onInput={(event) => event.currentTarget.setAttribute("aria-invalid", String(!event.currentTarget.validity.valid))} value={email} onChange={(event) => setEmail(event.target.value)} />
          </div>
          <small className="auth-field-error" id="forgot-email-error">Enter a valid email address.</small>
        </div>
        {message && <p className="auth-success-message" role="status">{message}</p>}
        <div className="auth-alert-slot">{error && <div className="auth-alert" key={error} role="alert"><svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" /><path d="M12 7v6m0 4h.01" /></svg><p>{error}</p></div>}</div>
        <button className="primary-button auth-primary-button" type="submit" disabled={loading} aria-busy={loading}>
          {loading && <span className="auth-spinner" aria-hidden="true" />}
          <span>{loading ? "Sending…" : "Send reset link"}</span>
        </button>
      </form>
      <div className="auth-footer"><Link to="/login">Back to sign in</Link></div>
    </AuthLayout>
  );
};
export default ForgotPassword;
