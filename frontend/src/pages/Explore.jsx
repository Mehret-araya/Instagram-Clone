import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../services/api";

const Explore = () => {
  const navigate = useNavigate();

  const [search, setSearch] = useState("");
  const [users, setUsers] = useState([]);
  const [posts, setPosts] = useState([]);
  const [hashtagPosts, setHashtagPosts] = useState([]);
  const [recentSearches, setRecentSearches] = useState([]);
  const [suggestedUsers, setSuggestedUsers] = useState([]);
  const [popularPosts, setPopularPosts] = useState([]);
  const [trending, setTrending] = useState([]);
  const [loading, setLoading] = useState(false);
  const searchTimer = useRef(null);
  const searchRequest = useRef(null);

  // Load recent searches when Explore opens
  useEffect(() => {
    let active = true;
    Promise.all([api.get("/search/recent"), api.get("/explore/users"), api.get("/explore/popular"), api.get("/explore/hashtags")]).then(([recent, usersResponse, popular, hashtags]) => {
      if (!active) return;
      setRecentSearches(recent.data.recentSearches || []);
      setSuggestedUsers(usersResponse.data.users || []);
      setPopularPosts(popular.data.posts || []);
      setTrending(hashtags.data.hashtags || []);
    }).catch(() => {}).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => () => {
    window.clearTimeout(searchTimer.current);
    searchRequest.current?.abort();
  }, []);

  const runSearch = async (value) => {
    searchRequest.current?.abort();
    const controller = new AbortController();
    searchRequest.current = controller;
    try {
      setLoading(true);
      const config = { params: { q: value }, signal: controller.signal };
      const [userResponse, postResponse, hashtagResponse] = await Promise.all([
        api.get("/search/users", config), api.get("/search/posts", config), api.get("/search/hashtags", config),
      ]);
      setUsers(userResponse.data.users || []);
      setPosts(postResponse.data.posts || []);
      setHashtagPosts(hashtagResponse.data.posts || []);
    } catch (error) {
      if (error.code !== "ERR_CANCELED") {
        setUsers([]); setPosts([]); setHashtagPosts([]);
      }
    } finally {
      if (searchRequest.current === controller) setLoading(false);
    }
  };

  // Search users, posts and hashtags
  const handleSearch = (e) => {
    const value = e.target.value;

    setSearch(value);

    if (!value.trim()) {
      setUsers([]);
      setPosts([]);
      setHashtagPosts([]);
      window.clearTimeout(searchTimer.current);
      searchRequest.current?.abort();
      return;
    }
    window.clearTimeout(searchTimer.current);
    searchTimer.current = window.setTimeout(() => runSearch(value), 250);
  };

  // Save search when user presses Enter
  const handleKeyDown = async (e) => {
    if (e.key !== "Enter") {
      return;
    }

    const value = search.trim();

    if (!value) {
      return;
    }

    try {
      const response = await api.post(
        "/search/recent",
        {
          search: value,
        }
      );

      setRecentSearches(
        response.data.recentSearches || []
      );


    } catch { setLoading(false); }
  };

  // Search again when clicking a recent search
  const handleRecentSearchClick = async (item) => {
    setSearch(item);
    window.clearTimeout(searchTimer.current);
    await runSearch(item);
  };

  return (
    <div
      style={{
        maxWidth: "600px",
        margin: "30px auto",
      }}
    >
      <h1>Explore</h1>

      <input
        type="text"
        placeholder="Search users or posts..."
        value={search}
        onChange={handleSearch}
        onKeyDown={handleKeyDown}
        style={{
          width: "100%",
          padding: "12px",
          marginBottom: "20px",
          border: "1px solid #ccc",
          borderRadius: "8px",
          boxSizing: "border-box",
        }}
      />

      {/* Recent Searches */}
      {!search && recentSearches.length > 0 && (
        <div
          style={{
            marginBottom: "20px",
          }}
        >
          <h2>Recent Searches</h2>

          {recentSearches.map((item, index) => (
            <div
              key={index}
              onClick={() =>
                handleRecentSearchClick(item)
              }
              style={{
                padding: "10px",
                borderBottom: "1px solid #ddd",
                cursor: "pointer",
              }}
            >
              {item}
            </div>
          ))}
        </div>
      )}

      {!search && trending.length > 0 && <section><h2>Trending hashtags</h2><div className="trend-tags">{trending.map((tag) => <button type="button" key={tag._id} onClick={() => { setSearch(`#${tag._id}`); runSearch(tag._id); }}>#{tag._id} <small>{tag.count}</small></button>)}</div></section>}
      {!search && suggestedUsers.length > 0 && <section><h2>Suggested for you</h2><div className="suggested-grid">{suggestedUsers.map((user) => <button type="button" key={user._id} onClick={() => navigate(`/profile/${user._id}`)}><strong>@{user.username}</strong><span>{user.bio || (user.isPrivate ? "Private account" : "Discover their posts")}</span></button>)}</div></section>}
      {!search && popularPosts.length > 0 && <section><h2>Popular posts</h2><div className="saved-grid">{popularPosts.map((post) => { const image = post.images?.[0] || post.image; return image?.url ? <button type="button" key={post._id} onClick={() => navigate(`/post/${post._id}`)}><img src={image.url} alt="Popular post" loading="lazy" /></button> : null; })}</div></section>}

      {loading && (
        <p>Searching...</p>
      )}

      {!loading &&
        search &&
        users.length === 0 &&
        posts.length === 0 &&
        hashtagPosts.length === 0 && (
          <p>No results found.</p>
        )}

      {/* Users */}
      {users.length > 0 && (
        <div>
          <h2>Users</h2>

          {users.map((user) => (
            <div
              key={user._id}
              onClick={() =>
                navigate(`/profile/${user._id}`)
              }
              style={{
                border: "1px solid #ddd",
                borderRadius: "8px",
                padding: "12px",
                marginBottom: "10px",
                cursor: "pointer",
              }}
            >
              <h3>
                {user.username}
              </h3>

              <p>
                {user.bio || "No bio yet"}
              </p>


              <button
  onClick={(e) => {
    e.stopPropagation();
    navigate(`/messages/${user._id}`);
  }}
  style={{
    marginTop: "8px",
    padding: "8px 14px",
    border: "none",
    borderRadius: "6px",
    cursor: "pointer",
  }}
>
  Message
</button>
            </div>
          ))}
        </div>
      )}

      {/* Posts */}
      {posts.length > 0 && (
        <div>
          <h2>Posts</h2>

          {posts.map((post) => (
            <div
              key={post._id}
              style={{
                border: "1px solid #ddd",
                borderRadius: "10px",
                marginBottom: "20px",
                overflow: "hidden",
                backgroundColor: "var(--surface)",
              }}
            >
              {(post.images?.length ? post.images : [post.image]).filter(Boolean).map((image, index) => <img key={image.public_id || image.url} src={image.url} alt={`Post image ${index + 1}`} style={{ width: "100%", maxHeight: "500px", objectFit: "cover" }} loading="lazy" />)}

              <div
                style={{
                  padding: "12px",
                }}
              >
                <h3>
                  {post.user?.username ||
                    "Unknown User"}
                </h3>

                <p>
                  {post.caption}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Hashtag Posts */}
      {hashtagPosts.length > 0 && (
        <div>
          <h2>Hashtag Posts</h2>

          {hashtagPosts.map((post) => (
            <div
              key={post._id}
              style={{
                border: "1px solid #ddd",
                borderRadius: "10px",
                marginBottom: "20px",
                overflow: "hidden",
                backgroundColor: "var(--surface)",
              }}
            >
              {(post.images?.length ? post.images : [post.image]).filter(Boolean).map((image, index) => <img key={image.public_id || image.url} src={image.url} alt={`Hashtag post image ${index + 1}`} style={{ width: "100%", maxHeight: "500px", objectFit: "cover" }} loading="lazy" />)}

              <div
                style={{
                  padding: "12px",
                }}
              >
                <h3>
                  {post.user?.username ||
                    "Unknown User"}
                </h3>

                <p>
                  {post.caption}
                </p>

                {post.hashtags?.length > 0 && (
                  <p>
                    {post.hashtags.map((tag) => (
                      <span
                        key={tag}
                        style={{
                          marginRight: "8px",
                        }}
                      >
                        #{tag}
                      </span>
                    ))}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default Explore;

