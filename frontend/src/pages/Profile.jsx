import { useCallback, useContext, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import api from "../services/api";
import { AuthContext } from "../context/AuthContextValue";
import { cancelFollowRequest, followUser, unfollowUser } from "../services/followService";

const Profile = () => {
  const { id } = useParams();
  const { user: currentUser } = useContext(AuthContext);
  const navigate = useNavigate();
  const [profile, setProfile] = useState(null);
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [hasMore, setHasMore] = useState(false);
  const [page, setPage] = useState(1);

  const fetchProfile = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { data } = await api.get(`/users/profile/${id}?page=1&limit=30`);
      setProfile(data.user);
      setPosts(data.user.posts || []);
      setHasMore(Boolean(data.user.hasMore));
      setPage(1);
    } catch (requestError) {
      setProfile(null);
      setPosts([]);
      setError(requestError.response?.data?.message || "Could not load this profile.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => { if (active) fetchProfile(); });
    return () => { active = false; };
  }, [fetchProfile]);

  const currentUserId = currentUser?._id || currentUser?.id;
  const isOwnProfile = String(currentUserId || "") === String(id);
  const isFollowing = Boolean(profile?.isFollowing);
  const isRequested = Boolean(profile?.isRequested);
  let safeWebsite = "";
  try {
    const websiteUrl = new URL(profile?.website || "");
    if (["http:", "https:"].includes(websiteUrl.protocol)) safeWebsite = websiteUrl.href;
  } catch { /* Ignore invalid legacy profile URLs. */ }

  const handleFollow = async () => {
    if (actionLoading || !profile) return;
    setActionLoading(true);
    setActionError("");
    try {
      if (isFollowing) await unfollowUser(id);
      else if (isRequested) {
        const result = await cancelFollowRequest(id);
        for (let index = 0; index < (result.notificationsMarkedRead || 0); index += 1) window.dispatchEvent(new Event("notification-read"));
      } else await followUser(id);
      await fetchProfile();
    } catch (requestError) {
      setActionError(requestError.response?.data?.message || "Could not update follow status.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleBlock = async () => {
    if (!window.confirm(`Block @${profile.username}?`)) return;
    setActionLoading(true);
    try {
      const { data } = await api.post(`/follow/block/${id}`);
      for (let index = 0; index < (data.notificationsMarkedRead || 0); index += 1) window.dispatchEvent(new Event("notification-read"));
      navigate("/");
    } catch (requestError) {
      setActionError(requestError.response?.data?.message || "Could not block this account.");
    } finally {
      setActionLoading(false);
    }
  };

  const loadMore = async () => {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    setActionError("");
    try {
      const { data } = await api.get(`/users/profile/${id}?page=${page + 1}&limit=30`);
      setPosts((items) => {
        const seen = new Set(items.map((post) => post._id));
        return [...items, ...(data.user.posts || []).filter((post) => !seen.has(post._id))];
      });
      setPage((value) => value + 1);
      setHasMore(Boolean(data.user.hasMore));
    } catch (requestError) {
      setActionError(requestError.response?.data?.message || "Could not load more posts.");
    } finally {
      setLoadingMore(false);
    }
  };

  if (loading) return <main className="page profile-page" aria-busy="true"><div className="profile-skeleton" /></main>;
  if (!profile) return <main className="page profile-page"><section className="feed-state" role="alert"><p>{error || "User not found"}</p><button type="button" onClick={fetchProfile}>Retry</button></section></main>;

  return (
    <main className="page profile-page">
      <header className="profile-header">
        <div className="profile-avatar">{profile.profilePicture ? <img src={profile.profilePicture} alt={`${profile.username}'s profile`} /> : <span>{profile.username?.[0]?.toUpperCase()}</span>}</div>
        <div className="profile-summary">
          <div className="profile-title"><h1>@{profile.username}</h1>{profile.displayName && <span>{profile.displayName}</span>}{profile.isPrivate && <span className="privacy-badge">Private</span>}</div>
          {!profile.isPrivate || isOwnProfile || isFollowing ? <p className="profile-bio">{profile.bio || "No bio yet"}</p> : <p>This account is private. Follow to see their posts.</p>}
          {safeWebsite && (!profile.isPrivate || isOwnProfile || isFollowing) && <a href={safeWebsite} target="_blank" rel="noreferrer">{profile.website}</a>}
          <div className="profile-actions">
            {isOwnProfile ? <button type="button" onClick={() => navigate("/edit-profile")}>Edit profile</button> : <>
              <button type="button" onClick={handleFollow} disabled={actionLoading}>{actionLoading ? "Updating…" : isFollowing ? "Following · Unfollow" : isRequested ? "Requested · Cancel" : "Follow"}</button>
              <button type="button" onClick={handleBlock} disabled={actionLoading}>Block</button>
            </>}
          </div>
          {actionError && <p role="alert" className="form-error">{actionError}</p>}
        </div>
      </header>

      <div className="profile-stats" aria-label="Profile statistics">
        {profile.postCount !== undefined && <span><strong>{profile.postCount}</strong> posts</span>}
        {profile.followers !== undefined && <Link to={`/profile/${id}/followers`}><strong>{Array.isArray(profile.followers) ? profile.followers.length : profile.followers}</strong> followers</Link>}
        {profile.following !== undefined && <Link to={`/profile/${id}/following`}><strong>{Array.isArray(profile.following) ? profile.following.length : profile.following}</strong> following</Link>}
      </div>

      {profile.isPrivate && !isFollowing && !isOwnProfile ? <section className="profile-private-state"><h2>Posts are private</h2><p>Follow this account to see its photos and videos.</p></section> : <>
        <h2 className="profile-posts-heading">Posts</h2>
        {posts.length === 0 ? <p className="profile-empty">No posts yet.</p> : <div className="profile-post-grid">{posts.map((post) => {
          const image = (post.images?.length ? post.images : [post.image]).find(Boolean);
          return <Link to={`/post/${post._id}`} key={post._id} aria-label={`Open post by ${profile.username}`}>
            {image && <img src={image.url} alt={post.caption || "Post"} loading="lazy" />}
          </Link>;
        })}</div>}
        {hasMore && <button type="button" disabled={loadingMore} onClick={loadMore}>{loadingMore ? "Loading…" : "Load more posts"}</button>}
      </>}
    </main>
  );
};

export default Profile;
