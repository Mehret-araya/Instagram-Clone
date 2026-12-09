
import User from "../models/User.js";
import Post from "../models/Post.js";
import { getVisibleAccountIds } from "../utils/access.js";

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Save Recent Search
export const saveRecentSearch = async (req, res, next) => {
  try {
    const { search } = req.body;

    if (typeof search !== "string" || !search.trim() || search.length > 100) {
      return res.status(400).json({
        message: "Search term is required",
      });
    }

    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    const searchTerm = search.trim();

    // Remove duplicate searches (case-insensitive)
    user.recentSearches = user.recentSearches.filter(
      (item) =>
        item.toLowerCase() !== searchTerm.toLowerCase()
    );

    // Add the latest search at the beginning
    user.recentSearches.unshift(searchTerm);

    // Keep only the last 10 searches
    user.recentSearches = user.recentSearches.slice(0, 10);

    await user.save();

    res.status(200).json({
      message: "Search saved successfully",
      recentSearches: user.recentSearches,
    });
  } catch (error) {
    next(error);
  }
};

// Get Recent Searches
export const getRecentSearches = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id)
      .select("recentSearches");

    if (!user) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    res.status(200).json({
      recentSearches: user.recentSearches,
    });
  } catch (error) {
    next(error);
  }
};

// Search Users
export const searchUsers = async (req, res, next) => {
  try {
    const { q } = req.query;

    if (typeof q !== "string" || !q.trim() || q.length > 50) {
      return res.status(400).json({
        message: "Search query is required",
      });
    }

    const users = await User.find({
      username: {
        $regex: escapeRegex(q.trim()),
        $options: "i",
      },
      _id: { $ne: req.user._id, $nin: req.user.blockedUsers },
      blockedUsers: { $ne: req.user._id },
    }).select("username profilePicture bio isPrivate _id").limit(30);

    res.status(200).json({
      message: "Users fetched successfully",
      count: users.length,
      users,
    });
  } catch (error) {
    next(error);
  }
};

// Search Hashtags
export const searchHashtags = async (req, res, next) => {
  try {
    const { q } = req.query;

    if (typeof q !== "string" || !q.trim() || q.length > 50) {
      return res.status(400).json({
        message: "Search query is required",
      });
    }

    const visibleIds = await getVisibleAccountIds(req.user);
    const posts = await Post.find({ user: { $in: visibleIds },
      hashtags: {
        $regex: escapeRegex(q.trim()),
        $options: "i",
      },
    }).populate("user", "username profilePicture").sort({ createdAt: -1 }).limit(30);

    res.status(200).json({
      message: "Hashtags found successfully",
      count: posts.length,
      posts,
    });
  } catch (error) {
    next(error);
  }
};

// Search Posts
export const searchPosts = async (req, res, next) => {
  try {
    const { q } = req.query;

    if (typeof q !== "string" || !q.trim() || q.length > 50) {
      return res.status(400).json({
        message: "Search query is required",
      });
    }

    const visibleIds = await getVisibleAccountIds(req.user);
    const posts = await Post.find({ user: { $in: visibleIds },
      caption: {
        $regex: escapeRegex(q.trim()),
        $options: "i",
      },
    }).populate("user", "username profilePicture").sort({ createdAt: -1 }).limit(30);

    res.status(200).json({
      message: "Posts fetched successfully",
      count: posts.length,
      posts,
    });
  } catch (error) {
    next(error);
  }
};
