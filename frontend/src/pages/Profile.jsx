import { useCallback, useContext, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

import api from "../services/api";
import { AuthContext } from "../context/AuthContextValue";

import {
  followUser,
  unfollowUser,
} from "../services/followService";

const Profile = () => {
  const { id } = useParams();
  const { user: currentUser } = useContext(AuthContext);
  const navigate = useNavigate();

  const [user, setUser] = useState(null);
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isFollowing, setIsFollowing] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [page, setPage] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);

  const fetchProfile = useCallback(async () => {
    try {
      const response = await api.get(
        `/users/profile/${id}?page=1&limit=30`
      );

      setUser(response.data.user);

      setPosts(
        response.data.user.posts || []
      );

      setIsFollowing(Boolean(response.data.user.isFollowing));
      setHasMore(Boolean(response.data.user.hasMore));
      setPage(1);

    } catch { setUser(null); }
    finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => { if (active) fetchProfile(); });
    return () => { active = false; };
  }, [fetchProfile]);

  const handleFollow = async () => {
    try {
      if (isFollowing) {
        await unfollowUser(id);
      } else {
        await followUser(id);
      }

      await fetchProfile();

    } catch (error) {
      window.alert(error.response?.data?.message || "Could not update follow status.");
    }
  };

  const handleBlock = async () => {
    if (!window.confirm(`Block @${user.username}?`)) return;
    try { await api.post(`/follow/block/${id}`); navigate("/"); }
    catch (error) { window.alert(error.response?.data?.message || "Could not block account."); }
  };

  const loadMore = async () => {
    if (loadingMore) return;
    setLoadingMore(true);
    try {
      const { data } = await api.get(`/users/profile/${id}?page=${page + 1}&limit=30`);
      setPosts((items) => [...items, ...(data.user.posts || [])]);
      setPage((value) => value + 1);
      setHasMore(Boolean(data.user.hasMore));
    } catch { window.alert("Could not load more posts."); }
    finally { setLoadingMore(false); }
  };

  if (loading) {
    return <p>Loading profile...</p>;
  }

  if (!user) {
    return <p>User not found</p>;
  }

  const isOwnProfile = (currentUser?._id || currentUser?.id) === id;

  return (
    <div
      style={{
        maxWidth: "600px",
        margin: "30px auto",
        textAlign: "center",
      }}
    >
      <h1>
        {user.username}
      </h1>

      <p>
        {user.bio || "No bio yet"}
      </p>

      {!isOwnProfile && <button
        onClick={handleFollow}
        style={{
          padding: "8px 20px",
          marginBottom: "20px",
          cursor: "pointer",
        }}
      >
        {isFollowing ? "Unfollow" : user.isRequested ? "Requested" : "Follow"}
      </button>}
      {!isOwnProfile && <button type="button" onClick={handleBlock}>Block</button>}
      {isOwnProfile && <button onClick={() => navigate("/edit-profile")}>Edit profile</button>}
      {user.isPrivate && !isFollowing && !isOwnProfile && <p>This account is private. Follow to see their posts.</p>}

      <div>
        <Link to={`/profile/${id}/followers`}>Followers: {Array.isArray(user.followers) ? user.followers.length : user.followers || 0}</Link>

        {"   "}

        <Link to={`/profile/${id}/following`}>Following: {Array.isArray(user.following) ? user.following.length : user.following || 0}</Link>

        {"   "}

        <span>
          Posts: {user.postCount || 0}
        </span>
      </div>

      <h2
        style={{
          marginTop: "30px",
        }}
      >
        Posts
      </h2>

      {user.isPrivate && !isFollowing && !isOwnProfile ? null : posts.length === 0 ? (
        <p>No posts yet.</p>
      ) : (
        <div
          style={{
            display: "grid",
            gridTemplateColumns:
              "repeat(3, 1fr)",
            gap: "5px",
          }}
        >
          {posts.map((post) => (
            <div key={post._id}>
              {(post.images?.length ? post.images : [post.image]).filter(Boolean).slice(0, 1).map((image) => <img key={image.public_id || image.url} src={image.url} alt="Post" style={{ width: "100%", height: "180px", objectFit: "cover" }} loading="lazy" />)}
            </div>
          ))}
        </div>
      )}
      {hasMore && <button type="button" disabled={loadingMore} onClick={loadMore}>{loadingMore ? "Loading…" : "Load more posts"}</button>}
    </div>
  );
};

export default Profile;

