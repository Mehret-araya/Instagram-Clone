import Post from "../models/Post.js";
import cloudinary from "../config/cloudinary.js";
import User from "../models/User.js";
import { canViewAccount } from "../utils/access.js";

// Create Post
export const createPost = async (req, res, next) => {
  let uploadedAssets = [];
  try {


    // Check authentication
    if (!req.user) {
      return res.status(401).json({
        message: "User not authenticated",
      });
    }


    // Check image upload
    const mediaFiles = Array.isArray(req.files)
      ? req.files
      : [...(req.files?.images || []), ...(req.files?.image || [])];
    const cleanupUploaded = async () => Promise.allSettled(mediaFiles.map((file) => file.filename ? cloudinary.uploader.destroy(file.filename) : Promise.resolve()));
    if (!mediaFiles.length) {
      return res.status(400).json({
        message: "Please upload an image",
      });
    }


    const { caption, hashtags } = req.body;
    if (caption !== undefined && (typeof caption !== "string" || caption.length > 2200)) {
      await cleanupUploaded();
      return res.status(400).json({ message: "Caption must be a string up to 2200 characters" });
    }


    let hashtagArray = [];

    if (hashtags) {

      if (!Array.isArray(hashtags) && typeof hashtags !== "string") {
        await cleanupUploaded();
        return res.status(400).json({ message: "Hashtags must be text or an array of text tags" });
      }

      if (Array.isArray(hashtags)) {
        hashtagArray = hashtags;
      }
      else {
        hashtagArray = hashtags
          .split(",")
          .map(tag => tag.trim())
          .filter(tag => tag.length > 0);
      }

    }
    if (hashtagArray.some((tag) => typeof tag !== "string") || hashtagArray.length > 30) {
      await cleanupUploaded();
      return res.status(400).json({ message: "A post can include at most 30 text hashtags" });
    }
    hashtagArray = [...new Set(hashtagArray.map((tag) => tag.trim().replace(/^#+/, "").toLowerCase()).filter(Boolean))];
    if (hashtagArray.some((tag) => tag.length > 50 || !/^[\p{L}\p{N}_]+$/u.test(tag))) {
      await cleanupUploaded();
      return res.status(400).json({ message: "Hashtags may contain letters, numbers, and underscores only" });
    }


    // Support both middleware styles
    const userId = req.user._id || req.user.id;


    if (!userId) {
      await cleanupUploaded();
      return res.status(400).json({
        message: "User ID missing from authentication",
      });
    }


    if (mediaFiles.length > 10) {
      await cleanupUploaded();
      return res.status(400).json({ message: "A post can contain at most 10 images" });
    }
    const images = mediaFiles.map((file) => ({ url: file.path, public_id: file.filename }));
    uploadedAssets = images;
    const post = await Post.create({

      user: userId,

      image: images[0],
      images,

      caption,

      hashtags: hashtagArray,

    });
    uploadedAssets = [];



    res.status(201).json({

      message: "Post created successfully",

      post,

    });


  } catch (error) {
    await Promise.allSettled(uploadedAssets.map((asset) => cloudinary.uploader.destroy(asset.public_id)));
    next(error);

  }
};




// Get All Posts
export const getAllPosts = async (req, res, next) => {
  try {
    const limit = Math.min(Math.max(Number.parseInt(req.query.limit, 10) || 10, 1), 30);
    const page = Math.max(Number.parseInt(req.query.page, 10) || 1, 1);
    const viewer = await User.findById(req.user._id).select("following blockedUsers");
    const blockedIds = (viewer?.blockedUsers || []).map((id) => id.toString());
    const followIds = (viewer?.following || []).map((id) => id.toString()).filter((id) => !blockedIds.includes(id));
    const allowedUsers = await User.find({
      _id: { $in: [...followIds, req.user._id], $nin: blockedIds },
      blockedUsers: { $ne: req.user._id },
      $or: [{ isPrivate: false }, { _id: { $in: [...followIds, req.user._id] } }],
    }).select("_id");
    const userIds = allowedUsers.map((account) => account._id);
    const posts = await Post.find({ user: { $in: userIds } })
      .populate("user", "username profilePicture")
      .populate("comments.user", "username profilePicture")
      .populate("comments.replies.user", "username profilePicture")
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit);
    const total = await Post.countDocuments({ user: { $in: userIds } });
    res.status(200).json({ posts, page, limit, total, hasMore: page * limit < total });

  }

  catch (error) {


    next(error);

  }
};



// Get Single Post
export const getPostById = async (req, res, next) => {
  try {

    const post = await Post.findById(req.params.id)
      .populate("user", "username profilePicture");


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
  try {
    const { caption, hashtags } = req.body;

    const post = await Post.findById(req.params.id);

    if (!post) {
      return res.status(404).json({
        message: "Post not found",
      });
    }

    // Only the owner can update the post
    if (post.user.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        message: "You cannot update this post",
      });
    }

    // Update caption
    if (caption !== undefined) {
      if (typeof caption !== "string" || caption.length > 2200) return res.status(400).json({ message: "Caption must be a string up to 2200 characters" });
      post.caption = caption;
    }

    // Update hashtags
    if (hashtags !== undefined) {
      if (!Array.isArray(hashtags) || hashtags.length > 30 || hashtags.some((tag) => typeof tag !== "string")) return res.status(400).json({ message: "Hashtags must be an array of up to 30 strings" });
      post.hashtags = hashtags.map((tag) => tag.trim().replace(/^#+/, "").toLowerCase()).filter((tag) => /^[\p{L}\p{N}_]{1,50}$/u.test(tag));
    }

    await post.save();

    res.status(200).json({
      message: "Post updated successfully",
      post,
    });
  } catch (error) {

    next(error);

  }
};


// Delete Post
export const deletePost = async (req, res, next) => {
  try {

    const post = await Post.findById(req.params.id);


    if (!post) {
      return res.status(404).json({
        message: "Post not found",
      });
    }


    if (post.user.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        message: "You cannot delete this post",
      });
    }


    // Delete image from Cloudinary
    const media = post.images?.length ? post.images : [post.image];
    await Promise.all(media.filter((asset) => asset?.public_id).map((asset) => cloudinary.uploader.destroy(asset.public_id)));


    await Post.findByIdAndDelete(req.params.id);


    res.status(200).json({
      message: "Post deleted successfully",
    });


  } catch (error) {

    next(error);

  }
};
