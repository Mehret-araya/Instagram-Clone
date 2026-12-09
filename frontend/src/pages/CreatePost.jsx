import { useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../services/api";

const CreatePost = () => {
  const [images, setImages] = useState([]);
  const [caption, setCaption] = useState("");
  const [hashtags, setHashtags] = useState("");
  const [previews, setPreviews] = useState([]);
  const [loading, setLoading] = useState(false);

  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();


    if (!images.length) {
      alert("Please select an image.");
      return;
    }

    try {
      setLoading(true);

      const formData = new FormData();
      images.forEach((image) => formData.append("images", image));
      formData.append("caption", caption);
      formData.append("hashtags", hashtags);

      await api.post("/posts", formData);


      alert("Post created successfully!");

      navigate("/");
    } 
    catch (error) {

  alert(
    error.response?.data?.message || 
    "Failed to create post."
  );
}
    
    finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        maxWidth: "500px",
        margin: "40px auto",
        padding: "20px",
        border: "1px solid #ddd",
        borderRadius: "10px",
        boxShadow: "0 2px 10px rgba(0,0,0,0.1)",
        backgroundColor: "var(--surface)",
      }}
    >
      <h1 style={{ textAlign: "center", marginBottom: "20px" }}>
        Create New Post
      </h1>

      <form onSubmit={handleSubmit}>
        <div style={{ marginBottom: "20px" }}>
          <label style={{ fontWeight: "bold" }}>Hashtags</label>
          <br />
          <input type="text" maxLength={1600} value={hashtags} onChange={(e) => setHashtags(e.target.value)} placeholder="travel, photography, friends" style={{ width: "100%", padding: "10px", borderRadius: "5px", border: "1px solid #ccc" }} />
          <small>Separate up to 30 tags with commas.</small>
        </div>

        <div style={{ marginBottom: "20px" }}>
          <label style={{ fontWeight: "bold" }}>Select up to 10 images</label>
          <br />
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            onChange={(e) => {
              const files = Array.from(e.target.files || []).slice(0, 10);
              previews.forEach((url) => URL.revokeObjectURL(url));
              setImages(files);
              setPreviews(files.map((file) => URL.createObjectURL(file)));
            }}
          />
        </div>

        {previews.length > 0 && (
          <div style={{ marginBottom: "20px", textAlign: "center" }}>
            {previews.map((preview, index) => <img key={preview} src={preview} alt={`Post image preview ${index + 1}`} style={{ width: "min(100%, 350px)", maxHeight: "350px", objectFit: "cover", borderRadius: "10px", margin: 4 }} />)}
          </div>
        )}

        <div style={{ marginBottom: "20px" }}>
          <label style={{ fontWeight: "bold" }}>Caption</label>
          <br />
          <textarea
            rows="4"
            style={{
              width: "100%",
              padding: "10px",
              borderRadius: "5px",
              border: "1px solid #ccc",
            }}
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            placeholder="Write a caption..."
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          style={{
            width: "100%",
            padding: "12px",
            backgroundColor: "#0095f6",
            color: "#fff",
            border: "none",
            borderRadius: "5px",
            cursor: loading ? "not-allowed" : "pointer",
            fontSize: "16px",
            fontWeight: "bold",
          }}
        >
          {loading ? "Creating..." : "Create Post"}
        </button>
      </form>

      {images.length > 0 && (
        <p
          style={{
            marginTop: "15px",
            textAlign: "center",
            color: "#555",
          }}
        >
          Selected images: {images.map((image) => image.name).join(", ")}
        </p>
      )}
    </div>
  );
};

export default CreatePost;
