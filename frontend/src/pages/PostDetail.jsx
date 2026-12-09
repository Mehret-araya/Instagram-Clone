import { useCallback, useContext, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import api from "../services/api";
import { AuthContext } from "../context/AuthContextValue";
import { validatePostImages } from "../utils/postValidation";

const PostDetail = () => {
  const { id } = useParams();
  const { user } = useContext(AuthContext);
  const [post, setPost] = useState(null);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [text, setText] = useState("");
  const [replyTarget, setReplyTarget] = useState(null);
  const [replyText, setReplyText] = useState("");
  const [success, setSuccess] = useState("");
  const [editingCaption, setEditingCaption] = useState(false);
  const [caption, setCaption] = useState("");
  const [hashtags, setHashtags] = useState("");
  const [replacementImages, setReplacementImages] = useState([]);
  const owner = String(post?.user?._id || post?.user) === String(user?._id || user?.id);
  const load = useCallback(async () => {
    setError("");
    try {
      const [{ data }, savedResult] = await Promise.all([api.get(`/posts/${id}`), api.get(`/saved/status/${id}`).catch(() => ({ data: { saved: false } }))]);
      setPost(data); setSaved(Boolean(savedResult.data.saved)); setCaption(data.caption || ""); setHashtags((data.hashtags || []).join(", "));
    } catch (requestError) { setError(requestError.response?.data?.message || "Post could not be loaded."); }
  }, [id]);
  useEffect(() => { Promise.resolve().then(load); }, [load]);
  const replaceComments = (comments) => setPost((current) => ({ ...current, comments }));
  const act = async (operation, message) => {
    setBusy(true); setError(""); setSuccess("");
    try { await operation(); if (message) setSuccess(message); }
    catch (requestError) { setError(requestError.response?.data?.message || "That action could not be completed. Please retry."); }
    finally { setBusy(false); }
  };
  const toggleLike = () => act(async () => {
    const liked = post.likes?.some((like) => String(like?._id || like) === String(user?._id || user?.id));
    const { data } = await (liked ? api.delete(`/likes/${id}`) : api.post(`/likes/${id}`));
    setPost((current) => ({ ...current, likes: data.likes ?? (liked ? current.likes.filter((like) => String(like?._id || like) !== String(user?._id || user?.id)) : [...(current.likes || []), user?._id || user?.id]) }));
  });
  const submitComment = (event) => { event.preventDefault(); if (!text.trim()) return; act(async () => { const { data } = await api.post(`/comments/${id}`, { text }); replaceComments(data.comments); setText(""); }, "Comment added."); };
  const submitReply = (event) => { event.preventDefault(); if (!replyText.trim() || !replyTarget) return; act(async () => { const { data } = await api.post(`/comments/${id}/${replyTarget}/reply`, { text: replyText }); replaceComments(data.comments); setReplyText(""); setReplyTarget(null); }, "Reply added."); };
  const editComment = (comment) => { const value = window.prompt("Edit comment", comment.text); if (value === null) return; act(async () => { const { data } = await api.put(`/comments/${id}/${comment._id}`, { text: value }); replaceComments(data.comments); }, "Comment updated."); };
  const deleteComment = (comment) => { if (!window.confirm("Delete this comment and its replies?")) return; act(async () => { const { data } = await api.delete(`/comments/${id}/${comment._id}`); replaceComments(data.comments); }, "Comment deleted."); };
  const editReply = (comment, reply) => { const value = window.prompt("Edit reply", reply.text); if (value === null) return; act(async () => { const { data } = await api.put(`/comments/${id}/${comment._id}/replies/${reply._id}`, { text: value }); replaceComments(data.comments); }, "Reply updated."); };
  const deleteReply = (comment, reply) => { if (!window.confirm("Delete this reply?")) return; act(async () => { const { data } = await api.delete(`/comments/${id}/${comment._id}/replies/${reply._id}`); replaceComments(data.comments); }, "Reply deleted."); };
  if (error && !post) return <main className="page"><p role="alert">{error}</p><button onClick={load}>Retry</button></main>;
  if (!post) return <main className="page"><div className="profile-skeleton" aria-label="Loading post" /></main>;
  const images = post.images?.length ? post.images : [post.image];
  const liked = post.likes?.some((like) => String(like?._id || like) === String(user?._id || user?.id));
  const save = () => act(async () => { await (saved ? api.delete(`/saved/${id}`) : api.post(`/saved/${id}`)); setSaved(!saved); }, saved ? "Post removed from saved." : "Post saved.");
  const editPost = (event) => { event.preventDefault(); const imageError = replacementImages.length ? validatePostImages(replacementImages) : ""; if (imageError) { setError(imageError); return; } act(async () => { let body = { caption, hashtags }; if (replacementImages.length) { body = new FormData(); body.append("caption", caption); body.append("hashtags", hashtags); replacementImages.forEach((image) => body.append("images", image)); } const { data } = await api.put(`/posts/${id}`, body); setPost(data.post); setReplacementImages([]); setEditingCaption(false); }, "Post updated."); };
  const deletePost = () => { if (!window.confirm("Delete this post?")) return; act(async () => { await api.delete(`/posts/${id}`); window.location.assign("/"); }); };
  return <main className="page post-detail"><article><header><Link to={`/profile/${post.user?._id}`}>{post.user?.username}</Link>{owner && <span className="post-owner-actions"><button type="button" onClick={() => setEditingCaption((value) => !value)}>Edit</button><button type="button" onClick={deletePost} disabled={busy}>Delete</button></span>}</header>{images.filter(Boolean).map((image, index) => <img key={image.public_id || image.url} src={image.url} alt={`Post image ${index + 1}`} loading="lazy" />)}
    {editingCaption ? <form className="detail-edit" onSubmit={editPost}><textarea value={caption} maxLength={2200} onChange={(event) => setCaption(event.target.value)} aria-label="Caption"/><input value={hashtags} onChange={(event) => setHashtags(event.target.value)} aria-label="Hashtags" placeholder="hashtags separated by commas"/><label>Replace images (optional)<input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={(event) => { const files = Array.from(event.target.files || []); const issue = validatePostImages(files); setError(issue); if (!issue) setReplacementImages(files); event.target.value = ""; }} /></label>{replacementImages.length > 0 && <p>{replacementImages.map((image) => image.name).join(", ")} will replace the current images.</p>}<button disabled={busy}>Save changes</button><button type="button" onClick={() => { setEditingCaption(false); setReplacementImages([]); }}>Cancel</button></form> : <><p>{post.caption}</p>{post.hashtags?.length > 0 && <p>{post.hashtags.map((tag) => `#${tag}`).join(" ")}</p>}</>}
    <div className="detail-actions"><button type="button" disabled={busy} onClick={toggleLike}>{liked ? "Unlike" : "Like"} · {post.likes?.length || 0}</button><button type="button" disabled={busy} onClick={save}>{saved ? "Unsave" : "Save"}</button><span>{post.comments?.length || 0} comments</span></div>
    {error && <p role="alert">{error}</p>}{success && <p role="status">{success}</p>}
    <section className="detail-comments" aria-label="Comments"><h2>Comments</h2>{!post.comments?.length && <p>No comments yet. Start the conversation.</p>}{(post.comments || []).map((comment) => { const mine = String(comment.user?._id || comment.user) === String(user?._id || user?.id); return <div className="detail-comment" key={comment._id}><p><b>{comment.user?.username || "User"}</b> {comment.text}</p>{mine && <span><button onClick={() => editComment(comment)}>Edit</button><button onClick={() => deleteComment(comment)}>Delete</button></span>}<button onClick={() => { setReplyTarget(comment._id); setReplyText(""); }}>Reply</button>{(comment.replies || []).map((reply) => { const replyMine = String(reply.user?._id || reply.user) === String(user?._id || user?.id); return <div className="detail-reply" key={reply._id}><p><b>{reply.user?.username || "User"}</b> {reply.text}</p>{replyMine && <span><button onClick={() => editReply(comment, reply)}>Edit</button><button onClick={() => deleteReply(comment, reply)}>Delete</button></span>}</div>; })}{replyTarget === comment._id && <form onSubmit={submitReply}><input value={replyText} maxLength={500} onChange={(event) => setReplyText(event.target.value)} placeholder="Write a reply"/><button disabled={busy}>Reply</button><button type="button" onClick={() => setReplyTarget(null)}>Cancel</button></form>}</div>; })}
    <form onSubmit={submitComment}><input value={text} maxLength={500} onChange={(event) => setText(event.target.value)} placeholder="Add a comment" aria-label="Add a comment"/><button disabled={busy || !text.trim()}>Post</button></form></section></article></main>;
};

export default PostDetail;
