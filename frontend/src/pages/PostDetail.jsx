import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import api from "../services/api";

const PostDetail = () => {
  const { id } = useParams();
  const [post, setPost] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    api.get(`/posts/${id}`).then(({ data }) => { if (active) setPost(data); })
      .catch((requestError) => { if (active) setError(requestError.response?.data?.message || "Post could not be loaded."); });
    return () => { active = false; };
  }, [id]);
  if (error) return <main className="page"><p role="alert">{error}</p></main>;
  if (!post) return <main className="page"><p>Loading post…</p></main>;
  const images = post.images?.length ? post.images : [post.image];
  return <main className="page post-detail"><article><header><Link to={`/profile/${post.user?._id}`}>{post.user?.username}</Link></header>{images.filter(Boolean).map((image, index) => <img key={image.public_id || image.url} src={image.url} alt={`Post image ${index + 1}`} />)}<p>{post.caption}</p><p>{post.likes?.length || 0} likes · {post.comments?.length || 0} comments</p>{post.hashtags?.length > 0 && <p>{post.hashtags.map((tag) => `#${tag}`).join(" ")}</p>}</article></main>;
};

export default PostDetail;
