import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import api from "../services/api";

const SavedPosts = () => {
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const inFlight = useRef(false);
  const loadPage = useCallback(async (pageNumber, append = false) => {
    if (inFlight.current) return;
    inFlight.current = true; setError("");
    try {
      const { data } = await api.get(`/saved?page=${pageNumber}&limit=30`);
      setPosts((current) => {
        const merged = append ? [...current, ...(data.posts || [])] : (data.posts || []);
        return [...new Map(merged.map((post) => [post._id, post])).values()];
      });
      setPage(pageNumber); setHasMore(Boolean(data.hasMore));
    } catch (requestError) { setError(requestError.response?.data?.message || "Saved posts could not be loaded."); }
    finally { inFlight.current = false; setLoading(false); setLoadingMore(false); }
  }, []);
  useEffect(() => { Promise.resolve().then(() => loadPage(1)); }, [loadPage]);
  const unsave = async (postId) => {
    setNotice(""); setError("");
    try { await api.delete(`/saved/${postId}`); setPosts((current) => current.filter((post) => post._id !== postId)); setNotice("Post removed from saved posts."); }
    catch (requestError) { setError(requestError.response?.data?.message || "Could not remove this saved post."); }
  };
  if (loading) return <main className="page"><div className="profile-skeleton" aria-label="Loading saved posts" /></main>;
  return <main className="page"><h1>Saved posts</h1>{error && <p role="alert">{error} <button type="button" onClick={() => loadPage(posts.length ? page : 1, posts.length > 0)}>Retry</button></p>}{notice && <p role="status">{notice}</p>}{!posts.length && !error ? <p>You have not saved any visible posts.</p> : <div className="saved-grid">{posts.map((post) => { const image = post.images?.[0] || post.image; return <div className="saved-card" key={post._id}><Link to={`/post/${post._id}`} aria-label={`Post by ${post.user?.username || "user"}`}><img src={image?.url} alt="" loading="lazy" /></Link><button type="button" onClick={() => unsave(post._id)} aria-label="Remove saved post">Unsave</button></div>; })}</div>}{hasMore && <button type="button" disabled={loadingMore} onClick={() => { setLoadingMore(true); loadPage(page + 1, true); }}>{loadingMore ? "Loading…" : "Load more"}</button>}</main>;
};
export default SavedPosts;
