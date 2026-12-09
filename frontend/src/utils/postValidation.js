export const MAX_POST_IMAGES = 10;
export const MAX_POST_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export const validatePostImages = (files, existingCount = 0) => {
  if (existingCount + files.length > MAX_POST_IMAGES) return `A post can contain at most ${MAX_POST_IMAGES} images.`;
  for (const file of files) {
    if (!ALLOWED_IMAGE_TYPES.has(file.type)) return "Choose JPEG, PNG, or WebP images only.";
    if (file.size > MAX_POST_IMAGE_BYTES) return `${file.name || "Each image"} must be 5 MB or smaller.`;
  }
  return "";
};

export const validatePostHashtags = (input) => {
  const tags = input.split(",").map((tag) => tag.trim().replace(/^#+/, "").trim()).filter(Boolean);
  if (tags.length > 30) return "A post can include at most 30 hashtags.";
  if (tags.some((tag) => tag.length > 50 || !/^[\p{L}\p{N}_]+$/u.test(tag))) {
    return "Hashtags may contain letters, numbers, and underscores only (up to 50 characters).";
  }
  return "";
};
