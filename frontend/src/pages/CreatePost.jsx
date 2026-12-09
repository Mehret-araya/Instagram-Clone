import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../services/api";
import { MAX_POST_IMAGES, validatePostHashtags, validatePostImages } from "../utils/postValidation";

const CreatePost = () => {
  const [images, setImages] = useState([]);
  const [previews, setPreviews] = useState([]);
  const [caption, setCaption] = useState("");
  const [hashtags, setHashtags] = useState("");
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [inputKey, setInputKey] = useState(0);
  const previewsRef = useRef([]);
  const navigate = useNavigate();

  useEffect(() => () => previewsRef.current.forEach((url) => URL.revokeObjectURL(url)), []);

  const chooseImages = (event) => {
    const files = Array.from(event.target.files || []);
    event.target.value = "";
    if (!files.length) return;
    const validationError = validatePostImages(files, images.length);
    if (validationError) { setError(validationError); return; }
    const nextPreviews = files.map((file) => URL.createObjectURL(file));
    previewsRef.current = [...previewsRef.current, ...nextPreviews];
    setImages((current) => [...current, ...files]);
    setPreviews((current) => [...current, ...nextPreviews]);
    setError("");
    setSuccess("");
  };

  const removeImage = (index) => {
    const [removedPreview] = previews[index] ? [previews[index]] : [];
    if (removedPreview) {
      URL.revokeObjectURL(removedPreview);
      previewsRef.current = previewsRef.current.filter((url) => url !== removedPreview);
    }
    setImages((current) => current.filter((_, fileIndex) => fileIndex !== index));
    setPreviews((current) => current.filter((_, previewIndex) => previewIndex !== index));
    setError("");
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setSuccess("");
    if (!images.length) { setError("Choose at least one image to create a post."); return; }
    const imageError = validatePostImages(images);
    const hashtagError = validatePostHashtags(hashtags);
    if (imageError || hashtagError) { setError(imageError || hashtagError); return; }

    const formData = new FormData();
    images.forEach((image) => formData.append("images", image));
    formData.append("caption", caption);
    formData.append("hashtags", hashtags);
    setLoading(true);
    setProgress(0);
    try {
      await api.post("/posts", formData, {
        onUploadProgress: (eventProgress) => {
          if (eventProgress.total) setProgress(Math.min(100, Math.round((eventProgress.loaded / eventProgress.total) * 100)));
        },
      });
      setProgress(100);
      setSuccess("Post created successfully.");
      previewsRef.current.forEach((url) => URL.revokeObjectURL(url));
      previewsRef.current = [];
      setImages([]);
      setPreviews([]);
      setCaption("");
      setHashtags("");
      setInputKey((key) => key + 1);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not upload your post. Your selected images are still available to retry.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="page create-post-page">
      <h1>Create a post</h1>
      <form className="create-post-form" onSubmit={handleSubmit}>
        <label className="post-field">Images <span>Select up to {MAX_POST_IMAGES} images; JPEG, PNG, or WebP, 5 MB each.</span>
          <input key={inputKey} type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={loading || images.length >= MAX_POST_IMAGES} onChange={chooseImages} />
        </label>

        {previews.length > 0 && <div className="post-image-previews">{previews.map((preview, index) => <figure key={preview}>
          <img src={preview} alt={`Selected post image ${index + 1}`} />
          <figcaption><span>{images[index]?.name}</span><button type="button" disabled={loading} aria-label={`Remove image ${index + 1}`} onClick={() => removeImage(index)}>Remove</button></figcaption>
        </figure>)}</div>}

        <label className="post-field">Caption <textarea rows="4" maxLength={2200} value={caption} disabled={loading} onChange={(event) => setCaption(event.target.value)} placeholder="Write a caption…" /><small>{caption.length}/2200</small></label>
        <label className="post-field">Hashtags <input type="text" maxLength={1600} value={hashtags} disabled={loading} onChange={(event) => setHashtags(event.target.value)} placeholder="travel, photography, friends" /><small>Separate up to 30 tags with commas.</small></label>

        {loading && <div className="upload-progress-wrap"><label htmlFor="post-upload-progress">Uploading images: {progress}%</label><progress id="post-upload-progress" max="100" value={progress} /></div>}
        {error && <p className="form-error" role="alert">{error}</p>}
        {success && <p className="form-success" role="status">{success} <button type="button" onClick={() => navigate("/")}>View feed</button></p>}
        <button className="primary-button" type="submit" disabled={loading}>{loading ? `Uploading ${progress}%` : "Share post"}</button>
      </form>
    </main>
  );
};

export default CreatePost;
