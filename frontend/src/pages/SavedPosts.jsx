import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../services/api";

const SavedPosts = () => {
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  useEffect(() => {
    let active = true;
    api.get("/saved?page=1&limit=30").then(({ data }) => { if (active) { setPosts(data.posts || []); setHasMore(Boolean(data.hasMore)); } }).catch(() => {}).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);
  const loadMore = async () => {
    setLoadingMore(true);
    try { const { data } = await api.get(`/saved?page=${page + 1}&limit=30`); setPosts((items) => [...items, ...(data.posts || [])]); setPage((value) => value + 1); setHasMore(Boolean(data.hasMore)); }
    catch { /* Keep the saved posts already loaded on screen. */ }
    finally { setLoadingMore(false); }
  };
  if (loading) return <main className="page"><p>Loading saved posts…</p></main>;
  return <main className="page"><h1>Saved posts</h1>{posts.length === 0 ? <p>You have not saved any visible posts.</p> : <div className="saved-grid">{posts.map((post) => { const image = post.images?.[0] || post.image; return <Link key={post._id} to={`/post/${post._id}`} aria-label={`Post by ${post.user?.username || "user"}`}><img src={image?.url} alt="" loading="lazy" /></Link>; })}</div>}{hasMore && <button type="button" disabled={loadingMore} onClick={loadMore}>{loadingMore ? "Loading…" : "Load more"}</button>}</main>;
};
export default SavedPosts;
