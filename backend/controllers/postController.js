import Post from "../models/Post.js";
import mongoose from "mongoose";
import cloudinary from "../config/cloudinary.js";
import User from "../models/User.js";
import { canViewAccount, getVisibleAccountIds } from "../utils/access.js";
import { buildFeedFilter, encodeFeedCursor, parseFeedPagination } from "../utils/feedPagination.js";

const getMediaFiles = (files) => Array.isArray(files) ? files : [...(files?.images || []), ...(files?.image || [])];
const cleanupMedia = async (files) => Promise.allSettled(files.filter((file) => file?.filename).map((file) => cloudinary.uploader.destroy(file.filename)));
const normalizeHashtags = (value) => {
  if (value === undefined) return { tags: [] };
  if (typeof value !== "string" && !Array.isArray(value)) return { error: "Hashtags must be text or an array of text tags" };
  const supplied = Array.isArray(value) ? value : value.split(",").map((tag) => tag.trim()).filter(Boolean);
  if (supplied.length > 30 || supplied.some((tag) => typeof tag !== "string")) return { error: "A post can include at most 30 text hashtags" };
  const tags = [...new Set(supplied.map((tag) => tag.trim().replace(/^#+/, "").toLowerCase()).filter(Boolean))];
  if (tags.some((tag) => tag.length > 50 || !/^[\p{L}\p{N}_]+$/u.test(tag))) return { error: "Hashtags may contain letters, numbers, and underscores only" };
  return { tags };
};

// Create Post
export const createPost = async (req, res, next) => {
  const mediaFiles = getMediaFiles(req.files);
  let uploadedAssets = [];
  try {
    if (!req.user) {
      await cleanupMedia(mediaFiles);
      return res.status(401).json({ message: "User not authenticated" });
    }
    const userId = req.user._id || req.user.id;
    if (!userId) return res.status(400).json({ message: "User ID missing from authentication" });
    const rejectAndCleanup = async (message) => { await cleanupMedia(mediaFiles); return res.status(400).json({ message }); };
    if (!mediaFiles.length) return res.status(400).json({ message: "Please upload at least one image" });
    if (mediaFiles.length > 10) return rejectAndCleanup("A post can contain at most 10 images");
    if (mediaFiles.some((file) => !file.path || !file.filename)) return rejectAndCleanup("One or more uploaded images could not be processed");
    const { caption, hashtags } = req.body || {};
    if (caption !== undefined && (typeof caption !== "string" || caption.length > 2200)) return rejectAndCleanup("Caption must be a string up to 2200 characters");
    const normalized = normalizeHashtags(hashtags);
    if (normalized.error) return rejectAndCleanup(normalized.error);
    const images = mediaFiles.map((file) => ({ url: file.path, public_id: file.filename }));
    uploadedAssets = images;
    const post = await Post.create({ user: userId, image: images[0], images, caption, hashtags: normalized.tags });
    uploadedAssets = [];
    return res.status(201).json({ message: "Post created successfully", post });
  } catch (error) {
    await Promise.allSettled(uploadedAssets.map((asset) => cloudinary.uploader.destroy(asset.public_id)));
    next(error);
  }
};




// Get All Posts
export const getAllPosts = async (req, res, next) => {
  try {
    const pagination = parseFeedPagination(req.query);
    if (pagination.error) return res.status(400).json({ message: pagination.error });

    // The shared visibility query includes the viewer, accepted follows, and public accounts,
    // while removing accounts blocked in either direction.
    const userIds = await getVisibleAccountIds(req.user);
    const query = buildFeedFilter(userIds, pagination.cursor);
    const fetchedPosts = await Post.find(query)
      .populate("user", "username profilePicture")
      .populate("comments.user", "username profilePicture")
      .populate("comments.replies.user", "username profilePicture")
      .sort({ createdAt: -1, _id: -1 })
      .limit(pagination.limit + 1);
    const hasMore = fetchedPosts.length > pagination.limit;
    const posts = fetchedPosts.slice(0, pagination.limit);
    const nextCursor = hasMore && posts.length ? encodeFeedCursor(posts[posts.length - 1]) : null;
    res.status(200).json({ posts, limit: pagination.limit, hasMore, nextCursor });

  }

  catch (error) {


    next(error);

  }
};



// Get Single Post
export const getPostById = async (req, res, next) => {
  try {
    if (!mongoose.isObjectIdOrHexString(req.params.id)) return res.status(400).json({ message: "Invalid post ID" });

    const post = await Post.findById(req.params.id)
      .populate("user", "username profilePicture")
      .populate("comments.user comments.replies.user", "username profilePicture");


    if (!post) {
      return res.status(404).json({
        message: "Post not found",
      });
    }

    const owner = await User.findById(post.user._id).select("isPrivate followers blockedUsers");
    if (!canViewAccount(req.user, owner)) return res.status(404).json({ message: "Post not found" });


    res.status(200).json(post);


  } catch (error) {

    next(error);

  }
};


// Update Post
export const updatePost = async (req, res, next) => {
  const mediaFiles = getMediaFiles(req.files);
  let savedNewMedia = false;
  try {
    const rejectAndCleanup = async (status, message) => { await cleanupMedia(mediaFiles); return res.status(status).json({ message }); };
    if (!mongoose.isObjectIdOrHexString(req.params.id)) return rejectAndCleanup(400, "Invalid post ID");
    const post = await Post.findById(req.params.id);
    if (!post) return rejectAndCleanup(404, "Post not found");
    if (post.user.toString() !== req.user._id.toString()) return rejectAndCleanup(403, "You cannot update this post");
    const { caption, hashtags } = req.body || {};
    if (caption !== undefined) {
      if (typeof caption !== "string" || caption.length > 2200) return rejectAndCleanup(400, "Caption must be a string up to 2200 characters");
      post.caption = caption;
    }
    if (hashtags !== undefined) {
      const normalized = normalizeHashtags(hashtags);
      if (normalized.error) return rejectAndCleanup(400, normalized.error);
      post.hashtags = normalized.tags;
    }
    const oldImages = post.images?.length ? post.images : [post.image];
    if (mediaFiles.length) {
      if (mediaFiles.length > 10) return rejectAndCleanup(400, "A post can contain at most 10 images");
      if (mediaFiles.some((file) => !file.path || !file.filename)) return rejectAndCleanup(400, "One or more uploaded images could not be processed");
      post.images = mediaFiles.map((file) => ({ url: file.path, public_id: file.filename }));
      post.image = post.images[0];
    }
    await post.save();
    savedNewMedia = mediaFiles.length > 0;
    const cleanup = savedNewMedia
      ? await Promise.allSettled(oldImages.filter((asset) => asset?.public_id).map((asset) => cloudinary.uploader.destroy(asset.public_id)))
      : [];
    const cleanupFailures = cleanup.filter((result) => result.status === "rejected").length;
    return res.status(200).json({ message: "Post updated successfully", post, assetCleanupPending: cleanupFailures > 0 });
  } catch (error) {
    if (!savedNewMedia) await cleanupMedia(mediaFiles);
    next(error);
  }
};


// Delete Post
export const deletePost = async (req, res, next) => {
  try {
    if (!mongoose.isObjectIdOrHexString(req.params.id)) return res.status(400).json({ message: "Invalid post ID" });
    const post = await Post.findById(req.params.id);
    if (!post) return res.status(404).json({ message: "Post not found" });
    if (post.user.toString() !== req.user._id.toString()) return res.status(403).json({ message: "You cannot delete this post" });
    const deletedPost = await Post.findOneAndDelete({ _id: post._id, user: req.user._id });
    if (!deletedPost) return res.status(404).json({ message: "Post not found" });

    const media = deletedPost.images?.length ? deletedPost.images : [deletedPost.image];
    const cleanup = await Promise.allSettled(media.filter((asset) => asset?.public_id).map((asset) => cloudinary.uploader.destroy(asset.public_id)));
    const cleanupFailures = cleanup.filter((result) => result.status === "rejected").length;
    const savedReferenceCleanup = User.updateMany({ savedPosts: deletedPost._id }, { $pull: { savedPosts: deletedPost._id } }).catch(() => null);
    await savedReferenceCleanup;
    return res.status(200).json({ message: "Post deleted successfully", assetCleanupPending: cleanupFailures > 0 });
  } catch (error) {

    next(error);

  }
};
