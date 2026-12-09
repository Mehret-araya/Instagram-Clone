import { useContext, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../services/api";
import { AuthContext } from "../context/AuthContextValue";

const ChangePassword = () => {
  const { logout } = useContext(AuthContext);
  const navigate = useNavigate();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const submit = async (event) => {
    event.preventDefault(); setLoading(true); setError("");
    try { await api.put("/auth/password", { currentPassword, newPassword }); logout(); navigate("/login", { replace: true }); }
    catch (requestError) { setError(requestError.response?.data?.message || "Could not change password."); }
    finally { setLoading(false); }
  };
  return <main className="page settings-page"><h1>Change password</h1><form className="settings-form" onSubmit={submit}><label>Current password<input type="password" autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} required /></label><label>New password<input type="password" autoComplete="new-password" minLength={8} maxLength={128} value={newPassword} onChange={(event) => setNewPassword(event.target.value)} required /></label>{error && <p className="form-error" role="alert">{error}</p>}<button className="primary-button" disabled={loading}>{loading ? "Updating…" : "Change password"}</button></form></main>;
};
export default ChangePassword;
