import { useCallback, useContext, useEffect, useRef, useState } from "react";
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
  const [activeTab, setActiveTab] = useState("posts");
  const [shareMessage, setShareMessage] = useState("");
  const tabRefs = useRef([]);
  const shareTimer = useRef(null);
  const profileTabs = [
    { id: "posts", label: "Posts", icon: <><rect x="3" y="3" width="18" height="18" rx="4" /><circle cx="12" cy="12" r="4" /><path d="M17.5 6.5h.01" /></> },
    { id: "reels", label: "Reels", icon: <><rect x="3" y="3" width="18" height="18" rx="4" /><path d="m10 8 6 4-6 4zM3 8h18M8 3l4 5M15 3l4 5" /></> },
    { id: "saved", label: "Saved", icon: <><path d="M6 4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17l-6-4-6 4z" /></> },
    { id: "tagged", label: "Tagged", icon: <><circle cx="8" cy="8" r="3" /><circle cx="16" cy="16" r="3" /><path d="m5 19 14-14" /></> },
  ];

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

  useEffect(() => () => window.clearTimeout(shareTimer.current), []);

  const currentUserId = currentUser?._id || currentUser?.id;
  const isOwnProfile = String(currentUserId || "") === String(id);
  const isFollowing = Boolean(profile?.isFollowing);
  const isRequested = Boolean(profile?.isRequested);
  const handleShareProfile = async () => {
    try {
      const profileUrl = `${window.location.origin}/profile/${id}`;
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(profileUrl);
      else {
        const temporaryInput = document.createElement("textarea");
        temporaryInput.value = profileUrl;
        temporaryInput.setAttribute("readonly", "");
        temporaryInput.style.position = "fixed";
        temporaryInput.style.opacity = "0";
        document.body.appendChild(temporaryInput);
        temporaryInput.select();
        const copied = document.execCommand("copy");
        temporaryInput.remove();
        if (!copied) throw new Error("Clipboard unavailable");
      }
      setShareMessage("Link copied");
      window.clearTimeout(shareTimer.current);
      shareTimer.current = window.setTimeout(() => setShareMessage(""), 2000);
    } catch {
      setShareMessage("Could not copy link");
      window.clearTimeout(shareTimer.current);
      shareTimer.current = window.setTimeout(() => setShareMessage(""), 2000);
    }
  };

  const handleTabKeyDown = (event, index) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const direction = event.key === "ArrowRight" ? 1 : -1;
    const nextIndex = (index + direction + profileTabs.length) % profileTabs.length;
    setActiveTab(profileTabs[nextIndex].id);
    tabRefs.current[nextIndex]?.focus();
  };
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

  const emptyCopy = {
    posts: ["No posts yet", `When @${profile.username} shares photos and videos, they'll appear here.`],
    reels: ["No reels yet", `Reels shared by @${profile.username} will appear here.`],
    saved: ["Nothing saved", isOwnProfile ? "Posts you save will appear here." : "Saved posts are only visible to their owner."],
    tagged: ["No tagged posts", `Posts that tag @${profile.username} will appear here.`],
  };

  return (
    <main className="page profile-page">
      <section className="profile-card" aria-label={`${profile.username}'s profile`}>
        <div className="profile-banner" aria-hidden="true" />
        <header className="profile-header">
          <div className="profile-avatar">{profile.profilePicture ? <img src={profile.profilePicture} alt={`${profile.username}'s profile`} /> : <span aria-hidden="true">{profile.username?.[0]?.toUpperCase()}</span>}</div>
          <div className="profile-summary">
            <div className="profile-title"><h1>@{profile.username}</h1>{profile.displayName && <span className="profile-display-name">{profile.displayName}</span>}{profile.isPrivate && <span className="privacy-badge"><svg aria-hidden="true" viewBox="0 0 24 24"><rect x="5" y="10" width="14" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></svg>Private</span>}</div>
            {!profile.isPrivate || isOwnProfile || isFollowing ? <p className="profile-bio">{profile.bio || "No bio yet"}</p> : <p className="profile-bio">This account is private. Follow to see their posts.</p>}
            {safeWebsite && (!profile.isPrivate || isOwnProfile || isFollowing) && <a className="profile-website" href={safeWebsite} target="_blank" rel="noreferrer">{profile.website}</a>}
            <div className="profile-actions">
              {isOwnProfile ? <><button className="profile-soft-button" type="button" onClick={() => navigate("/edit-profile")}>Edit profile</button><button className="profile-soft-button" type="button" onClick={handleShareProfile}>Share profile</button><button className="profile-settings-button" type="button" aria-label="Profile settings" onClick={() => navigate("/edit-profile")}><svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3" /><path d="m19 13.5 1.2.9-1.5 2.6-1.5-.6a7 7 0 0 1-1.6.9l-.3 1.6h-3l-.3-1.6a7 7 0 0 1-1.6-.9l-1.5.6-1.5-2.6 1.2-.9a7 7 0 0 1 0-1.8l-1.2-.9 1.5-2.6 1.5.6a7 7 0 0 1 1.6-.9l.3-1.6h3l.3 1.6a7 7 0 0 1 1.6.9l1.5-.6 1.5 2.6-1.2.9a7 7 0 0 1 0 1.8Z" /></svg></button></> : <><button className="profile-soft-button" type="button" onClick={handleFollow} disabled={actionLoading}>{actionLoading ? "Updating…" : isFollowing ? "Following · Unfollow" : isRequested ? "Requested · Cancel" : "Follow"}</button><button className="profile-soft-button" type="button" onClick={handleShareProfile}>Share profile</button>{(!profile.isPrivate || isFollowing) && <button className="profile-soft-button" type="button" onClick={() => navigate(`/messages/${id}`)}>Message</button>}<button className="profile-soft-button" type="button" onClick={handleBlock} disabled={actionLoading}>Block</button></>}
              <span className="profile-copy-status" aria-live="polite">{shareMessage}</span>
            </div>
            {actionError && <p role="alert" className="form-error">{actionError}</p>}
          </div>
        </header>
        <div className="profile-stats" aria-label="Profile statistics">
          <div className="profile-stat"><strong>{profile.postCount ?? posts.length}</strong><span>posts</span></div>
          {profile.followers !== undefined && <Link className="profile-stat" to={`/profile/${id}/followers`}><strong>{Array.isArray(profile.followers) ? profile.followers.length : profile.followers}</strong><span>followers</span></Link>}
          {profile.following !== undefined && <Link className="profile-stat" to={`/profile/${id}/following`}><strong>{Array.isArray(profile.following) ? profile.following.length : profile.following}</strong><span>following</span></Link>}
        </div>
      </section>

      <div className="profile-tabs" role="tablist" aria-label="Profile content">
        {profileTabs.map((tab, index) => <button key={tab.id} ref={(element) => { tabRefs.current[index] = element; }} id={`profile-tab-${tab.id}`} type="button" role="tab" aria-selected={activeTab === tab.id} aria-controls="profile-tabpanel" tabIndex={activeTab === tab.id ? 0 : -1} className={`profile-tab${activeTab === tab.id ? " is-active" : ""}`} onClick={() => setActiveTab(tab.id)} onKeyDown={(event) => handleTabKeyDown(event, index)}><svg aria-hidden="true" viewBox="0 0 24 24">{tab.icon}</svg><span>{tab.label}</span></button>)}
      </div>

      <section id="profile-tabpanel" className="profile-tabpanel" role="tabpanel" aria-labelledby={`profile-tab-${activeTab}`} tabIndex={0}>
        {profile.isPrivate && !isFollowing && !isOwnProfile ? <div className="profile-empty-state"><h2>Posts are private</h2><p>Follow this account to see its photos and videos.</p></div> : activeTab === "posts" && posts.length > 0 ? <div className="profile-post-grid">{posts.map((post) => {
          const image = (post.images?.length ? post.images : [post.image]).find(Boolean);
          return <Link to={`/post/${post._id}`} key={post._id} aria-label={`Open post by ${profile.username}`}>{image && <img src={image.url} alt={post.caption || "Post"} loading="lazy" />}</Link>;
        })}</div> : <div className="profile-empty-state"><div className="profile-empty-icon"><svg aria-hidden="true" viewBox="0 0 48 48" fill="none"><rect x="5.5" y="11.5" width="37" height="29" rx="5.5" /><path d="m15 11 3-5h12l3 5" /><circle cx="24" cy="26" r="8" /><circle cx="36" cy="17" r="1" /></svg></div><h2>{emptyCopy[activeTab][0]}</h2><p>{emptyCopy[activeTab][1]}</p>{activeTab === "posts" && isOwnProfile && <Link className="profile-gradient-button" to="/create">Share your first photo</Link>}</div>}
        {activeTab === "posts" && (!profile.isPrivate || isFollowing || isOwnProfile) && hasMore && <button className="profile-load-more" type="button" disabled={loadingMore} onClick={loadMore}>{loadingMore ? "Loading…" : "Load more posts"}</button>}
      </section>
    </main>
  );
};

export default Profile;
