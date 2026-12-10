import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../services/api";

const SEARCH_TYPES = [
  { key: "users", label: "Users", path: "/search/users", resultKey: "users" },
  { key: "posts", label: "Posts", path: "/search/posts", resultKey: "posts" },
  { key: "hashtags", label: "Hashtag posts", path: "/search/hashtags", resultKey: "posts" },
];

const Explore = () => {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [users, setUsers] = useState([]);
  const [posts, setPosts] = useState([]);
  const [hashtagPosts, setHashtagPosts] = useState([]);
  const [recentSearches, setRecentSearches] = useState([]);
  const [suggestedUsers, setSuggestedUsers] = useState([]);
  const [trending, setTrending] = useState([]);
  const [explorePosts, setExplorePosts] = useState([]);
  const [exploreCursor, setExploreCursor] = useState(null);
  const [exploreHasMore, setExploreHasMore] = useState(false);
  const [loadingExplore, setLoadingExplore] = useState(true);
  const [loadingMoreExplore, setLoadingMoreExplore] = useState(false);
  const [exploreError, setExploreError] = useState("");
  const [loadingSearch, setLoadingSearch] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [searchPages, setSearchPages] = useState({});
  const [searchMore, setSearchMore] = useState({});
  const [loadingCategory, setLoadingCategory] = useState("");
  const searchTimer = useRef(null);
  const searchRequest = useRef(null);
  const categoryRequests = useRef(new Set());

  const loadExplore = useCallback(async (cursor = null, append = false) => {
    if (append) setLoadingMoreExplore(true); else { setLoadingExplore(true); setExploreError(""); }
    try {
      const { data } = await api.get("/explore/posts", { params: { limit: 18, ...(cursor ? { cursor } : {}) } });
      setExplorePosts((current) => {
        const next = append ? [...current, ...(data.posts || [])] : (data.posts || []);
        return [...new Map(next.map((post) => [post._id, post])).values()];
      });
      setExploreCursor(data.nextCursor || null);
      setExploreHasMore(Boolean(data.hasMore));
    } catch (requestError) { setExploreError(requestError.response?.data?.message || "Explore posts could not be loaded."); }
    finally { setLoadingExplore(false); setLoadingMoreExplore(false); }
  }, []);

  const loadExploreContent = useCallback(async () => {
    setExploreError("");
    const results = await Promise.allSettled([api.get("/search/recent"), api.get("/explore/users"), api.get("/explore/hashtags")]);
    const [recent, suggested, hashtags] = results;
    if (recent.status === "fulfilled") setRecentSearches(recent.value.data.recentSearches || []);
    if (suggested.status === "fulfilled") setSuggestedUsers(suggested.value.data.users || []);
    if (hashtags.status === "fulfilled") setTrending(hashtags.value.data.hashtags || []);
    const failed = results.some((result) => result.status === "rejected");
    if (failed) setExploreError("Some Explore suggestions could not be loaded.");
  }, []);

  useEffect(() => { queueMicrotask(() => { loadExplore(); loadExploreContent(); }); }, [loadExplore, loadExploreContent]);
  useEffect(() => () => { window.clearTimeout(searchTimer.current); searchRequest.current?.abort(); }, []);

  const runSearch = useCallback(async (rawValue, page = 1, category = null) => {
    const value = rawValue.trim();
    if (!value) return;
    if (category && categoryRequests.current.has(category)) return;
    if (category) categoryRequests.current.add(category);
    searchRequest.current?.abort();
    const controller = new AbortController();
    searchRequest.current = controller;
    setSearchError("");
    if (category) setLoadingCategory(category); else setLoadingSearch(true);
    try {
      const targets = category ? SEARCH_TYPES.filter((item) => item.key === category) : SEARCH_TYPES;
      const results = await Promise.all(targets.map(async (item) => {
        const { data } = await api.get(item.path, { params: { q: value, page, limit: 15 }, signal: controller.signal });
        return { item, data };
      }));
      for (const { item, data } of results) {
        const setter = item.key === "users" ? setUsers : item.key === "posts" ? setPosts : setHashtagPosts;
        setter((current) => {
          const incoming = data[item.resultKey] || [];
          const combined = page === 1 ? incoming : [...current, ...incoming];
          return [...new Map(combined.map((entry) => [entry._id, entry])).values()];
        });
        setSearchPages((current) => ({ ...current, [item.key]: page }));
        setSearchMore((current) => ({ ...current, [item.key]: Boolean(data.hasMore) }));
      }
    } catch (requestError) {
      if (requestError.code !== "ERR_CANCELED") setSearchError(requestError.response?.data?.message || "Search failed. Please retry.");
    } finally {
      if (searchRequest.current === controller) { setLoadingSearch(false); setLoadingCategory(""); }
      if (category) categoryRequests.current.delete(category);
    }
  }, []);

  const handleSearch = (event) => {
    const value = event.target.value;
    setSearch(value);
    window.clearTimeout(searchTimer.current);
    searchRequest.current?.abort();
    setSearchError(""); setSearchMore({}); setSearchPages({});
    if (!value.trim()) { setUsers([]); setPosts([]); setHashtagPosts([]); setLoadingSearch(false); return; }
    setUsers([]); setPosts([]); setHashtagPosts([]);
    searchTimer.current = window.setTimeout(() => runSearch(value), 300);
  };

  const saveRecent = async () => {
    const value = search.trim();
    if (!value) return;
    try { const { data } = await api.post("/search/recent", { search: value }); setRecentSearches(data.recentSearches || []); }
    catch (requestError) { setSearchError(requestError.response?.data?.message || "Could not save this recent search."); }
  };

  const selectRecent = (value) => { setSearch(value); window.clearTimeout(searchTimer.current); runSearch(value); };
  const loadSearchMore = (category) => runSearch(search, (searchPages[category] || 1) + 1, category);
  const clearSearch = () => { setSearch(""); setUsers([]); setPosts([]); setHashtagPosts([]); setSearchMore({}); setSearchPages({}); setSearchError(""); searchRequest.current?.abort(); };
  const renderPerson = (person) => <article className="explore-person" key={person._id}>
    <Link className="explore-person-link" to={`/profile/${person._id}`}>
      {person.profilePicture ? <img src={person.profilePicture} alt="" loading="lazy" /> : <span aria-hidden="true">{person.username?.[0]?.toUpperCase()}</span>}
      <div><strong>@{person.username}</strong>{person.displayName && <span>{person.displayName}</span>}</div>
    </Link>
    <button className="explore-message-button" type="button" aria-label={`Message @${person.username}`} onClick={() => navigate(`/messages/${person._id}`)}>Message</button>
  </article>;
  const renderPostGrid = (items, ariaLabel) => items.length ? <div className="explore-grid" aria-label={ariaLabel}>{items.map((post) => { const image = post.images?.[0] || post.image; return <Link key={post._id} to={`/post/${post._id}`} aria-label={`Post by ${post.user?.username || "user"}`}>{image?.url ? <img src={image.url} alt="" loading="lazy" /> : <span>Post</span>}<span className="explore-post-caption">{post.caption || (post.hashtags || []).map((tag) => `#${tag}`).join(" ")}</span></Link>; })}</div> : null;

  return <main className="page explore-page">
    <h1>Explore</h1>
    <form className="explore-search" onSubmit={(event) => { event.preventDefault(); window.clearTimeout(searchTimer.current); runSearch(search); saveRecent(); }}>
      <input type="search" maxLength={50} placeholder="Search usernames, names, captions, or hashtags" value={search} onChange={handleSearch} aria-label="Search Explore" />
      {search && <button type="button" onClick={clearSearch}>Clear</button>}
      <button type="submit" disabled={!search.trim()}>Search</button>
    </form>
    {searchError && <section className="feed-state" role="alert"><p>{searchError}</p><button type="button" onClick={() => runSearch(search)}>Retry search</button></section>}
    {loadingSearch && <p role="status">Searching…</p>}
    {search.trim() && !loadingSearch && !searchError && !users.length && !posts.length && !hashtagPosts.length && <p className="profile-empty">No results found for “{search.trim()}”.</p>}

    {users.length > 0 && <section className="explore-section"><h2>People</h2><div className="explore-people">{users.map(renderPerson)}</div>{searchMore.users && <button type="button" disabled={loadingCategory === "users"} onClick={() => loadSearchMore("users")}>{loadingCategory === "users" ? "Loading…" : "More people"}</button>}</section>}
    {posts.length > 0 && <section className="explore-section"><h2>Posts</h2>{renderPostGrid(posts, "Search results")}{searchMore.posts && <button type="button" disabled={loadingCategory === "posts"} onClick={() => loadSearchMore("posts")}>{loadingCategory === "posts" ? "Loading…" : "More posts"}</button>}</section>}
    {hashtagPosts.length > 0 && <section className="explore-section"><h2>Hashtag results</h2>{renderPostGrid(hashtagPosts, "Hashtag search results")}{searchMore.hashtags && <button type="button" disabled={loadingCategory === "hashtags"} onClick={() => loadSearchMore("hashtags")}>{loadingCategory === "hashtags" ? "Loading…" : "More hashtag posts"}</button>}</section>}

    {!search.trim() && <>
      {recentSearches.length > 0 && <section className="explore-section"><h2>Recent searches</h2><div className="explore-recents">{recentSearches.map((item) => <button type="button" key={item} onClick={() => selectRecent(item)}>{item}</button>)}</div></section>}
      {exploreError && <section className="feed-state" role="alert"><p>{exploreError}</p><button type="button" onClick={() => { loadExplore(); loadExploreContent(); }}>Retry Explore</button></section>}
      {trending.length > 0 && <section className="explore-section"><h2>Trending hashtags</h2><div className="trend-tags">{trending.map((tag) => <button type="button" key={tag._id} onClick={() => { setSearch(`#${tag._id}`); runSearch(tag._id); }}>#{tag._id} <small>{tag.count}</small></button>)}</div></section>}
      {suggestedUsers.length > 0 && <section className="explore-section"><h2>Suggested people</h2><div className="suggested-grid">{suggestedUsers.map((person) => <article className="suggested-person" key={person._id}><Link to={`/profile/${person._id}`}><strong>@{person.username}</strong><span>{person.displayName || person.bio || "Discover their posts"}</span></Link><button className="explore-message-button" type="button" aria-label={`Message @${person.username}`} onClick={() => navigate(`/messages/${person._id}`)}>Message</button></article>)}</div></section>}
      <section className="explore-section"><h2>Discover posts</h2>{loadingExplore && <div className="explore-skeleton-grid" aria-label="Loading Explore posts">{Array.from({ length: 9 }, (_, index) => <div className="profile-skeleton" key={index} />)}</div>}{exploreError && !explorePosts.length && !loadingExplore && <p>Posts are temporarily unavailable.</p>}{!loadingExplore && !exploreError && !explorePosts.length && <p className="profile-empty">No public posts to explore yet.</p>}{renderPostGrid(explorePosts, "Public posts to explore")}{exploreHasMore && <button type="button" disabled={loadingMoreExplore} onClick={() => loadExplore(exploreCursor, true)}>{loadingMoreExplore ? "Loading more…" : "Load more posts"}</button>}</section>
    </>}
  </main>;
};

export default Explore;
