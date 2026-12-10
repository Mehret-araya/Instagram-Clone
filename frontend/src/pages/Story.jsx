import { useCallback, useContext, useEffect, useMemo, useState } from "react";
import api from "../services/api";
import { validateStoryFile } from "../utils/storyValidation";
import { AuthContext } from "../context/AuthContextValue";

const Story = () => {
  const { user } = useContext(AuthContext);
  const [stories, setStories] = useState([]);
  const [selected, setSelected] = useState(0);
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const active = stories[selected];
  const isOwner = useMemo(() => active?.user?._id === (user?.id || user?._id), [active, user]);

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try { const { data } = await api.get("/stories"); setStories(data.stories || []); setSelected(0); }
    catch (e) { setError(e.response?.data?.message || "Stories could not be loaded."); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { queueMicrotask(load); }, [load]);

  const chooseStory = async (index) => {
    setSelected(index);
    const story = stories[index];
    if (!story || story.viewedByMe) return;
    try { await api.put(`/stories/${story._id}/view`); setStories((items) => items.map((item) => item._id === story._id ? { ...item, viewedByMe: true } : item)); }
    catch (e) { setError(e.response?.data?.message || "This story could not be opened."); }
  };
  const upload = async (event) => {
    event.preventDefault(); const validation = validateStoryFile(file);
    if (validation) { setError(validation); return; }
    setUploading(true); setError(""); setMessage("");
    const body = new FormData(); body.append("image", file);
    try { await api.post("/stories", body); setFile(null); event.target.reset(); setMessage("Your story is live for 24 hours."); await load(); }
    catch (e) { setError(e.response?.data?.message || "Story upload failed."); }
    finally { setUploading(false); }
  };
  const remove = async () => {
    if (!active) return;
    if (!window.confirm("Delete this story? This cannot be undone.")) return;
    try { await api.delete(`/stories/${active._id}`); setStories((items) => items.filter((item) => item._id !== active._id)); setSelected(0); setMessage("Story deleted."); }
    catch (e) { setError(e.response?.data?.message || "Story could not be deleted."); }
  };
  const step = (delta) => { const next = selected + delta; if (next >= 0 && next < stories.length) chooseStory(next); };

  return <main className="page stories-page">
    <h1>Stories</h1>
    <form className="story-upload" onSubmit={upload}><label>Share a story <input type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime" onChange={(e) => { setFile(e.target.files?.[0] || null); setError(""); }} /></label><button className="primary-button" disabled={uploading || !file}>{uploading ? "Uploading…" : "Share story"}</button><small>JPEG, PNG, WebP, MP4, WebM, or MOV; up to 50 MB. Stories expire after 24 hours.</small></form>
    {error && <p className="form-error" role="alert">{error} <button type="button" onClick={load}>Retry</button></p>}{message && <p role="status">{message}</p>}
    {loading ? <p role="status">Loading stories…</p> : stories.length === 0 ? <p className="profile-empty">No active stories from you or people you follow.</p> : <div className="story-layout">
      <nav className="story-list" aria-label="Available stories">{stories.map((story, index) => <button type="button" key={story._id} aria-pressed={selected === index} className={story.viewedByMe ? "story-seen" : "story-unseen"} onClick={() => chooseStory(index)}><strong>@{story.user?.username}</strong><span>{story.viewedByMe ? "Viewed" : "New"}</span></button>)}</nav>
      {active && <article className="story-viewer"><header><strong>@{active.user?.username}</strong><span>Expires {new Date(active.expiresAt).toLocaleString()}</span></header>{active.mediaType === "video" ? <video src={active.image?.url} controls autoPlay playsInline /> : <img src={active.image?.url} alt={`Story by ${active.user?.username}`} />}<footer><button type="button" disabled={selected === 0} onClick={() => step(-1)}>Previous</button><span>{selected + 1} / {stories.length}</span><button type="button" disabled={selected >= stories.length - 1} onClick={() => step(1)}>Next</button>{isOwner && <><span>{active.viewerCount || 0} views</span><button type="button" onClick={remove}>Delete story</button></>}</footer></article>}
    </div>}
  </main>;
};
export default Story;
