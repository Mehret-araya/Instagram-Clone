import { useContext, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../services/api";
import { AuthContext } from "../context/AuthContextValue";
import { Link } from "react-router-dom";

const EditProfile = () => {
  const navigate = useNavigate();
  const { user, setUser } = useContext(AuthContext);
  const [bio, setBio] = useState("");
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState("");
  const [isPrivate, setIsPrivate] = useState(false);
  const [picture, setPicture] = useState(null);
  const [loadedUserId, setLoadedUserId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [blockedUsers, setBlockedUsers] = useState([]);
  const [picturePreview, setPicturePreview] = useState("");
  const userId = user?._id || user?.id;
  const userEmail = user?.email || "";

  useEffect(() => {
    if (!userId) return undefined;
    let active = true;
    Promise.all([api.get(`/users/${userId}`), api.get("/users/blocked")]).then(([{ data }, blocked]) => {
      if (!active) return;
      setError("");
      setBio(data.user.bio || "");
      setUsername(data.user.username || "");
      setDisplayName(data.user.displayName || "");
      setEmail(data.user.email || userEmail);
      setWebsite(data.user.website || "");
      setIsPrivate(Boolean(data.user.isPrivate));
      setPicturePreview(data.user.profilePicture || "");
      setBlockedUsers(blocked.data.users || []);
    }).catch((requestError) => { if (active) setError(requestError.response?.data?.message || "Could not load your profile settings."); }).finally(() => { if (active) setLoadedUserId(userId); });
    return () => { active = false; };
  }, [userEmail, userId]);

  useEffect(() => {
    if (!picture) return undefined;
    const reader = new FileReader();
    reader.onload = () => { if (typeof reader.result === "string") setPicturePreview(reader.result); };
    reader.readAsDataURL(picture);
    return () => reader.abort();
  }, [picture]);

  const unblock = async (blockedId) => {
    try {
      await api.delete(`/follow/block/${blockedId}`);
      setBlockedUsers((items) => items.filter((item) => item._id !== blockedId));
    } catch { setError("Could not unblock this account."); }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const data = new FormData();
      data.append("bio", bio);
      data.append("username", username);
      data.append("displayName", displayName);
      data.append("email", email);
      data.append("website", website);
      data.append("isPrivate", String(isPrivate));
      if (picture) data.append("profilePicture", picture);
      const response = await api.put("/users/profile", data);
      const nextUser = { ...user, ...response.data.user };
      setUser(nextUser);
      navigate(`/profile/${userId}`);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not update your profile.");
    } finally {
      setSaving(false);
    }
  };

  if (!userId) return <main className="page"><p className="form-error" role="alert">Your session has expired. Please sign in again.</p></main>;
  if (loadedUserId !== userId) return <main className="page"><p>Loading settings…</p></main>;

  return (
    <main className="page settings-page">
      <h1>Edit profile</h1>
      <form className="settings-form" onSubmit={handleSubmit}>
        <Link to="/change-password">Change password</Link>
        {picturePreview && <img className="profile-picture-preview" src={picturePreview} alt="Profile picture preview" />}
        <label>Username<input type="text" minLength={3} maxLength={30} pattern="[a-zA-Z0-9._]+" required value={username} onChange={(event) => setUsername(event.target.value)} /></label>
        <label>Display name<input type="text" maxLength={50} value={displayName} onChange={(event) => setDisplayName(event.target.value)} /></label>
        <label>Email<input type="email" maxLength={254} required value={email} onChange={(event) => setEmail(event.target.value)} /></label>
        <label>Bio<textarea maxLength={150} value={bio} onChange={(event) => setBio(event.target.value)} /></label>
        <label>Website<input type="url" maxLength={2048} value={website} onChange={(event) => setWebsite(event.target.value)} placeholder="https://example.com" /></label>
        <label>Profile photo<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => setPicture(event.target.files?.[0] || null)} /><small>JPEG, PNG, or WebP, up to 5 MB.</small></label>
        <label className="privacy-option"><input type="checkbox" checked={isPrivate} onChange={(event) => setIsPrivate(event.target.checked)} /> Private account</label>
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="primary-button" type="submit" disabled={saving}>{saving ? "Saving…" : "Save changes"}</button>
      </form>
      <section className="blocked-list"><h2>Blocked accounts</h2>{blockedUsers.length === 0 ? <p>No blocked accounts.</p> : blockedUsers.map((blocked) => <div key={blocked._id}><span>{blocked.username}</span><button type="button" onClick={() => unblock(blocked._id)}>Unblock</button></div>)}</section>
    </main>
  );
};

export default EditProfile;
