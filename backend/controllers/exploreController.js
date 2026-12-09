
import Post from "../models/Post.js";
import User from "../models/User.js";
import { getVisibleAccountIds } from "../utils/access.js";

// Get Trending Hashtags
export const getTrendingHashtags = async (req, res, next) => {
  try {
    const visibleIds = await getVisibleAccountIds(req.user);
    const hashtags = await Post.aggregate([
      { $match: { user: { $in: visibleIds } } },
      {
        $unwind: "$hashtags",
      },
      {
        $group: {
          _id: "$hashtags",
          count: { $sum: 1 },
        },
      },
      {
        $sort: {
          count: -1,
        },
      },
      {
        $limit: 10,
      },
    ]);

    res.status(200).json({
      message: "Trending hashtags fetched successfully",
      hashtags,
    });
  } catch (error) {
    next(error);
  }
};

// Get Recommended Users
export const getRecommendations = async (req, res, next) => {
  try {
    const currentUser = await User.findById(req.user._id)
      .populate("following");

    if (!currentUser) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    const followingIds = currentUser.following.map(
      (user) => user._id
    );

    const recommendations = await User.find({
      _id: {
        $nin: [...followingIds, currentUser._id, ...currentUser.blockedUsers],
      },
      blockedUsers: { $ne: currentUser._id },
    })
      .select("username profilePicture bio isPrivate")
      .limit(10);

    res.status(200).json({
      message: "Recommendations fetched successfully",
      count: recommendations.length,
      users: recommendations,
    });
  } catch (error) {
    next(error);
  }
};

// Get Suggested Users
export const getSuggestedUsers = async (req, res, next) => {
  try {
    const currentUser = await User.findById(req.user._id);

    if (!currentUser) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    const suggestedUsers = await User.find({
      _id: {
        $nin: [
          ...currentUser.following,
          currentUser._id,
          ...currentUser.blockedUsers,
          ...currentUser.blockedUsers,
        ],
      },
      blockedUsers: { $ne: currentUser._id },
    })
      .select("username profilePicture bio isPrivate")
      .limit(10);

    res.status(200).json({
      message: "Suggested users fetched successfully",
      count: suggestedUsers.length,
      users: suggestedUsers,
    });
  } catch (error) {
    next(error);
  }
};

// Get Popular Posts
export const getPopularPosts = async (req, res, next) => {
  try {
    const visibleIds = await getVisibleAccountIds(req.user);
    const posts = await Post.aggregate([
      { $match: { user: { $in: visibleIds } } },
      {
        $addFields: {
          engagement: {
            $add: [
              { $size: { $ifNull: ["$likes", []] } },
              { $size: { $ifNull: ["$comments", []] } },
            ],
          },
        },
      },
      {
        $sort: {
          engagement: -1,
        },
      },
      {
        $limit: 20,
      },
    ]);

    res.status(200).json({
      message: "Popular posts fetched successfully",
      posts,
    });
  } catch (error) {
    next(error);
  }
};
