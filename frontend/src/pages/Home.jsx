import { useContext, useEffect, useRef, useState } from "react";
import api from "../services/api";
import { fetchFeedPage } from "../services/api";
import { Link } from "react-router-dom";
import { AuthContext } from "../context/AuthContextValue";

const Home = () => {
  const { user } = useContext(AuthContext);
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [nextCursor, setNextCursor] = useState(null);
  const [hasMore, setHasMore] = useState(false);
  const [paginationError, setPaginationError] = useState("");
  const [error, setError] = useState("");
  const [commentText, setCommentText] = useState({});
  const [replyText, setReplyText] = useState({});
  const [savedPosts, setSavedPosts] = useState([]);
  const [pendingLikes, setPendingLikes] = useState({});
  const [likeErrors, setLikeErrors] = useState({});
  const [pendingComments, setPendingComments] = useState({});
  const [pendingCommentDeletes, setPendingCommentDeletes] = useState({});
  const [commentErrors, setCommentErrors] = useState({});
  const [postActionErrors, setPostActionErrors] = useState({});
  const pendingLikeIds = useRef(new Set());
  const pendingCommentPostIds = useRef(new Set());
  const pendingCommentIds = useRef(new Set());
  const initialRequestInFlight = useRef(false);
  const paginationRequestInFlight = useRef(false);

  useEffect(() => {
    fetchPosts();
  }, []);

  const fetchPosts = async () => {
    if (initialRequestInFlight.current) return;
    initialRequestInFlight.current = true;
    setLoading(true);
    setError("");
    try {
      const [response, savedResponse] = await Promise.all([
        fetchFeedPage({ limit: 10 }),
        api.get("/saved"),
      ]);
      setPosts(response.data.posts || []);
      setHasMore(Boolean(response.data.hasMore));
      setNextCursor(response.data.nextCursor || null);
      setSavedPosts((savedResponse.data.posts || []).map((post) => post._id));
    } catch {
      setError("Could not load your feed. Check your connection and try again.");
    } finally {
      initialRequestInFlight.current = false;
      setLoading(false);
    }
  };

  const loadMore = async () => {
    if (!hasMore || loadingMore || paginationRequestInFlight.current || !nextCursor) return;
    paginationRequestInFlight.current = true;
    setLoadingMore(true);
    setPaginationError("");
    try {
      const response = await fetchFeedPage({ cursor: nextCursor, limit: 10 });
      setPosts((current) => {
        const seen = new Set(current.map((post) => post._id));
        return [...current, ...(response.data.posts || []).filter((post) => !seen.has(post._id))];
      });
      setHasMore(Boolean(response.data.hasMore));
      setNextCursor(response.data.nextCursor || null);
    } catch {
      setPaginationError("Could not load more posts. Please try again.");
    } finally {
      paginationRequestInFlight.current = false;
      setLoadingMore(false);
    }
  };

const getCurrentUserId = () => {
  return user?._id || user?.id;
};

const normalizeLikeId = (like) => {
  if (!like) return null;
  if (typeof like === "string") return like;
  if (like._id) return like._id.toString();
  if (like.id) return like.id.toString();
  if (typeof like.toString === "function") return like.toString();
  return null;
};

const handleLike = async (postId) => {
  if (pendingLikeIds.current.has(postId)) {
    return;
  }

  const currentUserId = getCurrentUserId();
  const post = posts.find((item) => item._id === postId);

  if (!currentUserId || !post) {
    setLikeErrors((previous) => ({
      ...previous,
      [postId]: !currentUserId
        ? "Please log in to like posts."
        : "This post could not be found.",
    }));
    return;
  }

  const alreadyLiked = post.likes?.some(
    (like) => normalizeLikeId(like) === currentUserId.toString()
  );

  pendingLikeIds.current.add(postId);
  setPendingLikes((previous) => ({ ...previous, [postId]: true }));
  setLikeErrors((previous) => ({ ...previous, [postId]: "" }));

  try {
    const response = alreadyLiked
      ? await api.delete(`/likes/${postId}`)
      : await api.post(`/likes/${postId}`);

    if (!Array.isArray(response.data.likes)) {
      throw new Error("The server returned an invalid likes response.");
    }

    setPosts((previousPosts) =>
      previousPosts.map((item) =>
        item._id === postId
          ? { ...item, likes: response.data.likes }
          : item
      )
    );
  } catch (error) {
    setLikeErrors((previous) => ({
      ...previous,
      [postId]:
        error.response?.data?.message ||
        error.message ||
        "Failed to update like. Please try again.",
    }));
  } finally {
    pendingLikeIds.current.delete(postId);
    setPendingLikes((previous) => ({ ...previous, [postId]: false }));
  }
};
             
  
const handleComment = async (postId) => {
  if (pendingCommentPostIds.current.has(postId)) {
    return;
  }

  const text = commentText[postId]?.trim();

  if (!text) {
    setCommentErrors((previous) => ({
      ...previous,
      [postId]: "Comment text is required.",
    }));
    return;
  }

  if (!getCurrentUserId()) {
    setCommentErrors((previous) => ({
      ...previous,
      [postId]: "Please log in to comment.",
    }));
    return;
  }

  pendingCommentPostIds.current.add(postId);
  setPendingComments((previous) => ({ ...previous, [postId]: true }));
  setCommentErrors((previous) => ({ ...previous, [postId]: "" }));

  try {
    const response = await api.post(`/comments/${postId}`, { text });

    if (!Array.isArray(response.data.comments)) {
      throw new Error("The server returned an invalid comments response.");
    }

    setPosts((previousPosts) =>
      previousPosts.map((post) =>
        post._id === postId
          ? { ...post, comments: response.data.comments }
          : post
      )
    );

    setCommentText((previous) => ({ ...previous, [postId]: "" }));
  } catch (error) {
    setCommentErrors((previous) => ({
      ...previous,
      [postId]:
        error.response?.data?.message ||
        error.message ||
        "Failed to add comment. Please try again.",
    }));
  } finally {
    pendingCommentPostIds.current.delete(postId);
    setPendingComments((previous) => ({ ...previous, [postId]: false }));
  }
};

const handleDeleteComment = async (postId, commentId) => {
  if (pendingCommentIds.current.has(commentId)) {
    return;
  }

  pendingCommentIds.current.add(commentId);
  setPendingCommentDeletes((previous) => ({
    ...previous,
    [commentId]: true,
  }));
  setCommentErrors((previous) => ({ ...previous, [postId]: "" }));

  try {
    const response = await api.delete(
      `/comments/${postId}/${commentId}`
    );

    if (!Array.isArray(response.data.comments)) {
      throw new Error("The server returned an invalid comments response.");
    }

    setPosts((previousPosts) =>
      previousPosts.map((post) =>
        post._id === postId
          ? { ...post, comments: response.data.comments }
          : post
      )
    );
  } catch (error) {
    setCommentErrors((previous) => ({
      ...previous,
      [postId]:
        error.response?.data?.message ||
        error.message ||
        "Failed to delete comment. Please try again.",
    }));
  } finally {
    pendingCommentIds.current.delete(commentId);
    setPendingCommentDeletes((previous) => ({
      ...previous,
      [commentId]: false,
    }));
  }
};

const handleReply = async (postId, commentId) => {
  const text = replyText[commentId]?.trim();
  if (!text) return;
  try {
    const { data } = await api.post(`/comments/${postId}/${commentId}/reply`, { text });
    setPosts((items) => items.map((post) => post._id === postId ? { ...post, comments: data.comments } : post));
    setReplyText((items) => ({ ...items, [commentId]: "" }));
  } catch (error) {
    setCommentErrors((items) => ({ ...items, [postId]: error.response?.data?.message || "Could not add reply." }));
  }
};

const handleDeleteReply = async (postId, commentId, replyId) => {
  try {
    const { data } = await api.delete(`/comments/${postId}/${commentId}/replies/${replyId}`);
    setPosts((items) => items.map((post) => post._id === postId ? { ...post, comments: data.comments } : post));
  } catch (error) {
    setCommentErrors((items) => ({ ...items, [postId]: error.response?.data?.message || "Could not delete reply." }));
  }
};

const handleSave = async (postId) => {
  try {
    const alreadySaved = savedPosts.includes(postId);

    if (alreadySaved) {
      await api.delete(`/saved/${postId}`);

      setSavedPosts((previous) =>
        previous.filter((id) => id !== postId)
      );
    } else {
      await api.post(`/saved/${postId}`);

      setSavedPosts((previous) => [
        ...previous,
        postId,
      ]);
    }
  } catch (error) {
    setPostActionErrors((items) => ({ ...items, [postId]: error.response?.data?.message || "Could not update saved posts." }));
  }
};

const handleDeletePost = async (post) => {
  if (!window.confirm("Delete this post? This cannot be undone.")) return;
  try {
    await api.delete(`/posts/${post._id}`);
    setPosts((items) => items.filter((item) => item._id !== post._id));
  } catch (error) {
    setPostActionErrors((items) => ({ ...items, [post._id]: error.response?.data?.message || "Could not delete the post." }));
  }
};

const handleEditPost = async (post) => {
  const caption = window.prompt("Edit post caption", post.caption || "");
  if (caption === null) return;
  try {
    const response = await api.put(`/posts/${post._id}`, { caption });
    setPosts((items) => items.map((item) => item._id === post._id ? { ...item, caption: response.data.post.caption } : item));
  } catch (error) {
    setPostActionErrors((items) => ({ ...items, [post._id]: error.response?.data?.message || "Could not update the post." }));
  }
};

const handleSharePost = async (post) => {
  const url = `${window.location.origin}/post/${post._id}`;
  try {
    if (navigator.share) await navigator.share({ title: "A post", text: post.caption || "View this post", url });
    else { await navigator.clipboard.writeText(url); setPostActionErrors((items) => ({ ...items, [post._id]: "Post link copied." })); }
  } catch (error) {
    if (error.name !== "AbortError") setPostActionErrors((items) => ({ ...items, [post._id]: "Could not share this post." }));
  }
};

  if (loading) {
    return <main className="page feed-page" aria-label="Loading your feed" aria-busy="true">
      <h1>Home Feed</h1>
      {[1, 2, 3].map((item) => <article className="feed-skeleton" key={item}>
        <div className="skeleton-line skeleton-user" />
        <div className="skeleton-image" />
        <div className="skeleton-line" />
        <div className="skeleton-line skeleton-short" />
      </article>)}
    </main>;
  }


  if (error) {
    return <main className="page feed-page"><h1>Home Feed</h1><section className="feed-state" role="alert">
      <p>{error}</p><button type="button" onClick={fetchPosts}>Retry</button>
    </section></main>;
  }


  return (
    <div
      style={{
        maxWidth: "600px",
        margin: "20px auto",
      }}
    >

      <h1>Home Feed</h1>


      {posts.length === 0 ? (

        <section className="feed-state"><h2>Your feed is quiet</h2><p>Follow people or explore public posts to find something to see.</p><Link to="/explore">Explore posts</Link></section>

      ) : (

        posts.map((post) => (

          <div
            key={post._id}
            style={{
              border: "1px solid #ddd",
              borderRadius: "10px",
              marginBottom: "20px",
              overflow: "hidden",
              backgroundColor: "var(--surface)",
              boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
            }}
          >


            <div
              style={{
                padding: "10px",
                fontWeight: "bold",
              }}
            >
              <Link to={`/profile/${post.user?._id || post.user}`}>
                {post.user?.username || "Unknown User"}
              </Link>
            </div>



            {(post.images?.length ? post.images : [post.image]).filter(Boolean).map((image, index) => (
              <img key={image.public_id || image.url} src={image.url} alt={`Post image ${index + 1}`} style={{ width: "100%", maxHeight: "500px", objectFit: "cover" }} loading="lazy" />
            ))}



            <div
              style={{
                padding:"15px",
              }}
            >

              <p>
                {post.caption}
              </p>

              {(() => {
                const currentUserId = user?._id || user?.id;
                const isLikedByCurrentUser = post.likes?.some(
                  (like) => normalizeLikeId(like) === currentUserId?.toString()
                );

                return (
                  <button
                    onClick={() => handleLike(post._id)}
                    disabled={!currentUserId || pendingLikes[post._id]}
                    style={{
                      padding: "8px 15px",
                      border: "none",
                      borderRadius: "5px",
                      backgroundColor: isLikedByCurrentUser
                        ? "#e0245e"
                        : "#0095f6",
                      color: "white",
                      cursor: !currentUserId || pendingLikes[post._id]
                        ? "not-allowed"
                        : "pointer",
                    }}
                  >
                    {pendingLikes[post._id]
                      ? "Updating..."
                      : isLikedByCurrentUser
                        ? "💔 Unlike"
                        : "❤️ Like"}
                  </button>
                );
              })()}

              {likeErrors[post._id] && (
                <p role="alert" style={{ color: "red" }}>
                  {likeErrors[post._id]}
                </p>
              )}

              <button
                onClick={() => handleSave(post._id)}
                style={{
                  padding: "8px 15px",
                  border: "none",
                  borderRadius: "5px",
                  backgroundColor: "#555",
                  color: "white",
                  cursor: "pointer",
                  marginLeft: "10px",
                }}
              >
                {savedPosts.includes(post._id)
                  ? "🔖 Saved"
                  : "🔖 Save"}
              </button>

              <button type="button" onClick={() => handleSharePost(post)} style={{ marginLeft: 10 }}>Share</button>
              {(post.user?._id || post.user)?.toString() === getCurrentUserId()?.toString() && <span className="post-owner-actions"><button type="button" onClick={() => handleEditPost(post)}>Edit</button><button type="button" onClick={() => handleDeletePost(post)}>Delete</button></span>}
              {postActionErrors[post._id] && <p role="status">{postActionErrors[post._id]}</p>}

              <p>
                {post.likes?.length || 0} Likes
              </p>


              <div>

  <input
    type="text"
    placeholder="Add a comment..."
    value={commentText[post._id] || ""}
    onChange={(e) =>
      setCommentText({
        ...commentText,
        [post._id]: e.target.value,
      })
    }
    style={{
      padding:"8px",
      width:"70%",
      marginRight:"5px",
    }}
  />


  <button
    onClick={() => handleComment(post._id)}
    disabled={!getCurrentUserId() || pendingComments[post._id]}
    style={{
      padding:"8px",
      cursor: !getCurrentUserId() || pendingComments[post._id]
        ? "not-allowed"
        : "pointer",
    }}
  >
    {pendingComments[post._id] ? "Commenting..." : "Comment"}
  </button>

  {commentErrors[post._id] && (
    <p role="alert" style={{ color: "red" }}>
      {commentErrors[post._id]}
    </p>
  )}

</div>

<div>


{post.comments?.map((comment) => (
  <div
    key={comment._id}
    style={{
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      marginTop: "10px",
      padding: "8px",
      borderBottom: "1px solid #eee",
    }}
  >
    <div>
      <strong>
        {comment.user?.username || "User"}
      </strong>

      <p style={{ margin: "4px 0" }}>
        {comment.text}
      </p>
    </div>
    {comment.replies?.map((reply) => <div key={reply._id} className="reply-row"><span><strong>{reply.user?.username || "User"}</strong> {reply.text}</span>{(reply.user?._id || reply.user)?.toString() === getCurrentUserId()?.toString() && <button type="button" onClick={() => handleDeleteReply(post._id, comment._id, reply._id)}>Delete</button>}</div>)}
    <form className="reply-form" onSubmit={(event) => { event.preventDefault(); handleReply(post._id, comment._id); }}><input aria-label="Reply" value={replyText[comment._id] || ""} maxLength={500} onChange={(event) => setReplyText((items) => ({ ...items, [comment._id]: event.target.value }))} placeholder="Reply to comment…" /><button type="submit">Reply</button></form>

    {normalizeLikeId(comment.user) === getCurrentUserId()?.toString() && (
      <button
        onClick={() => handleDeleteComment(post._id, comment._id)}
        disabled={pendingCommentDeletes[comment._id]}
        style={{
          border: "none",
          background: "transparent",
          color: "red",
          cursor: pendingCommentDeletes[comment._id]
            ? "not-allowed"
            : "pointer",
        }}
      >
        {pendingCommentDeletes[comment._id] ? "Deleting..." : "Delete"}
      </button>
    )}
  </div>
))}

{commentErrors[post._id] && (
  <p role="alert" style={{ color: "red" }}>
    {commentErrors[post._id]}
  </p>
)}

</div>

            </div>


          </div>

        ))

      )}

      {hasMore && (
        <button type="button" onClick={loadMore} disabled={loadingMore}>
          {loadingMore ? "Loading…" : "Load more posts"}
        </button>
      )}
      {loadingMore && <div className="feed-more-skeleton" aria-label="Loading more posts" />}
      {paginationError && <p role="alert">{paginationError} <button type="button" onClick={loadMore}>Retry</button></p>}

    </div>
  );
  
};


export default Home;
