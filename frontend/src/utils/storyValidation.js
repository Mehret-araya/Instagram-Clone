export const MAX_STORY_FILE_BYTES = 50 * 1024 * 1024;
const ALLOWED_STORY_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "video/mp4", "video/webm", "video/quicktime"]);

export const validateStoryFile = (file) => {
  if (!file || !ALLOWED_STORY_TYPES.has(file.type)) return "Choose a JPEG, PNG, WebP, MP4, WebM, or MOV story.";
  if (file.size > MAX_STORY_FILE_BYTES) return "Story files must be 50 MB or smaller.";
  return "";
};
