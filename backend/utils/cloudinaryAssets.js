export const profilePicturePublicIdFromUrl = (imageUrl, cloudName) => {
  if (typeof imageUrl !== "string" || typeof cloudName !== "string" || !cloudName) return null;
  try {
    const url = new URL(imageUrl);
    if (url.protocol !== "https:" || url.hostname !== "res.cloudinary.com") return null;
    const segments = url.pathname.split("/").filter(Boolean).map((segment) => decodeURIComponent(segment));
    if (segments[0] !== cloudName) return null;
    const uploadIndex = segments.findIndex((segment, index) => segment === "upload" && segments[index - 1] === "image");
    if (uploadIndex < 0) return null;
    const assetSegments = segments.slice(uploadIndex + 1);
    if (/^v\d+$/.test(assetSegments[0] || "")) assetSegments.shift();
    if (assetSegments[0] !== "instagram-clone" || assetSegments[1] !== "profiles") return null;
    const lastIndex = assetSegments.length - 1;
    assetSegments[lastIndex] = assetSegments[lastIndex].replace(/\.[a-z\d]{2,5}$/i, "");
    return assetSegments.length > 2 && assetSegments.every(Boolean) ? assetSegments.join("/") : null;
  } catch {
    return null;
  }
};
