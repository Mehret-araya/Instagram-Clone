import { useCallback, useContext, useEffect, useMemo, useState } from "react";
import api from "../services/api";
import { AuthContext } from "../context/AuthContextValue";

const Story = () => {
  const { user: currentUser } = useContext(AuthContext);
  const [stories, setStories] = useState([]);
  const [selected, setSelected] = useState(0);
  const [viewInfo, setViewInfo] = useState(null);
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  const loadStories = useCallback(async () => {
    try {
      const { data } = await api.get("/stories");
      setStories(data.stories || []);
      setSelected(0);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not load stories.");
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { queueMicrotask(loadStories); }, [loadStories]);

  const story = stories[selected];
  useEffect(() => {
    if (!story?._id) return undefined;
    let active = true;
    api.put(`/stories/${story._id}/view`).then(({ data }) => { if (active) setViewInfo((current) => ({ storyId: story._id, views: data.views, viewers: current?.storyId === story._id ? current.viewers : [] })); }).catch(() => {});
    if ((story.user?._id || story.user) === (currentUser?._id || currentUser?.id)) {
      api.get(`/stories/${story._id}/viewers`).then(({ data }) => { if (active) setViewInfo((current) => current?.storyId === story._id ? { ...current, viewers: data.viewers || [] } : current); }).catch(() => {});
    }
    const timer = window.setTimeout(() => setSelected((index) => (index + 1) % stories.length), 7000);
    return () => { active = false; window.clearTimeout(timer); };
  }, [currentUser, story?._id, story?.user, stories.length]);

  const grouped = useMemo(() => {
    const groups = new Map();
    for (const item of stories) {
      const id = item.user?._id;
      if (!groups.has(id)) groups.set(id, { user: item.user, stories: [] });
      groups.get(id).stories.push(item);
    }
    return [...groups.values()];
  }, [stories]);
  const views = viewInfo?.storyId === story?._id ? viewInfo.views : null;
  const viewers = viewInfo?.storyId === story?._id ? viewInfo.viewers : [];

  const uploadStory = async (event) => {
    event.preventDefault();
    if (!file) return;
    setUploading(true); setError("");
    try {
      const data = new FormData(); data.append("image", file);
      await api.post("/stories", data);
      setFile(null);
      event.currentTarget.reset();
      await loadStories();
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not upload story.");
    } finally { setUploading(false); }
  };

  return <main className="page stories-page">
    <h1>Stories</h1>
    <form className="story-upload" onSubmit={uploadStory}>
      <label>Add an image or video story <input type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime" onChange={(event) => setFile(event.target.files?.[0] || null)} /></label>
      <button className="primary-button" type="submit" disabled={!file || uploading}>{uploading ? "Uploading…" : "Share story"}</button>
    </form>
    {error && <p role="alert" className="form-error">{error}</p>}
    {loading ? <p>Loading stories…</p> : grouped.length === 0 ? <p>No active stories. Share one to get started.</p> : <div className="story-layout">
      <div className="story-list" aria-label="Active stories">{grouped.map((group) => <button key={group.user?._id} type="button" onClick={() => setSelected(stories.findIndex((item) => item.user?._id === group.user?._id))}><strong>{group.user?.username || "User"}</strong><span>{group.stories.length} {group.stories.length === 1 ? "story" : "stories"}</span></button>)}</div>
      {story && <section className="story-viewer" aria-label={`Story by ${story.user?.username || "user"}`}>
        <header><strong>{story.user?.username}</strong><span>{new Date(story.createdAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</span></header>
        {story.mediaType === "video" ? <video src={story.image?.url} autoPlay controls playsInline /> : <img src={story.image?.url} alt={`Story by ${story.user?.username || "user"}`} />}
        <footer><button type="button" onClick={() => setSelected((index) => (index - 1 + stories.length) % stories.length)}>Previous</button><span>{selected + 1} / {stories.length}</span><button type="button" onClick={() => setSelected((index) => (index + 1) % stories.length)}>Next</button>{views !== null && <small>{views} views</small>}{viewers.length > 0 && <small>Viewed by {viewers.map((viewer) => viewer.username).join(", ")}</small>}</footer>
      </section>}
    </div>}
  </main>;
};

export default Story;
