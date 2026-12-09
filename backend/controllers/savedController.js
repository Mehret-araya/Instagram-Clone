
import User from "../models/User.js";
import Post from "../models/Post.js";
import { canViewPost } from "../utils/access.js";

export const getSavedPosts = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).select("savedPosts");
    const page = Math.max(Number.parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(Number.parseInt(req.query.limit, 10) || 30, 1), 50);
    const posts = await Post.find({ _id: { $in: user.savedPosts } })
      .populate("user", "username profilePicture")
      .sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit);
    const visiblePosts = [];
    for (const post of posts) if (await canViewPost(req.user, post)) visiblePosts.push(post);
    res.json({ posts: visiblePosts, page, limit, hasMore: page * limit < user.savedPosts.length });
  } catch (error) { next(error); }
};

// Save Post
export const savePost = async (req, res, next) => {
  try {
    const { postId } = req.params;

    const post = await Post.findById(postId);

    if (!post) {
      return res.status(404).json({
        message: "Post not found",
      });
    }
    if (!await canViewPost(req.user, post)) return res.status(404).json({ message: "Post not found" });

    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    if (user.savedPosts.some((id) => id.toString() === postId)) {
      return res.status(400).json({
        message: "Post already saved",
      });
    }

    user.savedPosts.push(postId);

    await user.save();

    res.status(200).json({
      message: "Post saved successfully",
      savedPosts: user.savedPosts,
    });
  } catch (error) {
    next(error);
  }
};

// Unsave Post
export const unsavePost = async (req, res, next) => {
  try {
    const { postId } = req.params;

    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    if (
      !user.savedPosts.some((id) => id.toString() === postId)
    ) {
      return res.status(400).json({
        message: "Post is not saved",
      });
    }

    user.savedPosts = user.savedPosts.filter(
      (id) => id.toString() !== postId
    );

    await user.save();

    res.status(200).json({
      message: "Post unsaved successfully",
      savedPosts: user.savedPosts,
    });
  } catch (error) {
    next(error);
  }
};
