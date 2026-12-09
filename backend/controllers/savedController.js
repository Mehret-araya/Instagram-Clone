
import User from "../models/User.js";
import Post from "../models/Post.js";
import { canViewPost, getVisibleAccountIds } from "../utils/access.js";
import mongoose from "mongoose";

export const getSavedPosts = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).select("savedPosts");
    if (!user) return res.status(404).json({ message: "User not found" });
    const rawPage = req.query.page ?? "1";
    const rawLimit = req.query.limit ?? "30";
    if (!/^\d+$/.test(String(rawPage)) || !/^\d+$/.test(String(rawLimit))) return res.status(400).json({ message: "Invalid pagination parameters" });
    const page = Number(rawPage);
    const limit = Number(rawLimit);
    if (page < 1 || limit < 1 || limit > 50) return res.status(400).json({ message: "Page must be positive and limit must be between 1 and 50" });
    const visibleAccounts = await getVisibleAccountIds(req.user);
    const filter = { _id: { $in: user.savedPosts }, user: { $in: visibleAccounts } };
    const [posts, total] = await Promise.all([Post.find(filter)
      .populate("user", "username profilePicture")
      .sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit), Post.countDocuments(filter)]);
    res.json({ posts, page, limit, total, hasMore: page * limit < total });
  } catch (error) { next(error); }
};

// Save Post
export const savePost = async (req, res, next) => {
  try {
    const { postId } = req.params;
    if (!mongoose.isObjectIdOrHexString(postId)) return res.status(400).json({ message: "Invalid post ID" });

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

    const updated = await User.findOneAndUpdate({ _id: user._id, savedPosts: { $ne: post._id } }, { $addToSet: { savedPosts: post._id } }, { new: true }).select("savedPosts");
    if (!updated) return res.status(400).json({ message: "Post already saved" });

    res.status(200).json({
      message: "Post saved successfully",
      savedPosts: updated.savedPosts,
    });
  } catch (error) {
    next(error);
  }
};

// Unsave Post
export const unsavePost = async (req, res, next) => {
  try {
    const { postId } = req.params;
    if (!mongoose.isObjectIdOrHexString(postId)) return res.status(400).json({ message: "Invalid post ID" });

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

export const getSavedPostStatus = async (req, res, next) => {
  try {
    const { postId } = req.params;
    if (!mongoose.isObjectIdOrHexString(postId)) return res.status(400).json({ message: "Invalid post ID" });
    const post = await Post.findById(postId);
    if (!post || !await canViewPost(req.user, post)) return res.status(404).json({ message: "Post not found" });
    const user = await User.findById(req.user._id).select("savedPosts");
    return res.json({ saved: Boolean(user?.savedPosts.some((id) => id.toString() === postId)) });
  } catch (error) { next(error); }
};
