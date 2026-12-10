export const MAX_STORY_FILE_BYTES = 50 * 1024 * 1024;
const ALLOWED_STORY_MIME = new Set(["image/jpeg", "image/png", "image/webp", "video/mp4", "video/webm", "video/quicktime"]);

export const validateStoryUpload = (file) => {
  if (!file || !ALLOWED_STORY_MIME.has(file.mimetype)) return "Stories support JPEG, PNG, WebP, MP4, WebM, and MOV media";
  if (Number.isFinite(file.size) && file.size > MAX_STORY_FILE_BYTES) return "Story files must be 50 MB or smaller";
  return "";
};
