
import User from "../models/User.js";
import Post from "../models/Post.js";
import { canViewAccount, isBlockedEitherWay } from "../utils/access.js";
import cloudinary from "../config/cloudinary.js";
import { profilePicturePublicIdFromUrl } from "../utils/cloudinaryAssets.js";

// ========================================
// GET USER PROFILE
// ========================================
export const getUserProfile = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id)
      .select("username displayName email profilePicture bio website followers following isPrivate blockedUsers");

    if (!user) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    if (!canViewAccount(req.user, user)) return res.status(404).json({ message: "User not found" });
    user.followRequests = undefined;
    user.blockedUsers = undefined;
    user.savedPosts = undefined;
    user.recentSearches = undefined;
    if (req.user._id.toString() !== user._id.toString()) user.email = undefined;

    res.status(200).json({
      message: "User profile fetched successfully",
      user,
    });
  } catch (error) {
    next(error);
  }
};

export const getBlockedUsers = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).populate("blockedUsers", "username profilePicture");
    res.json({ users: user?.blockedUsers || [] });
  } catch (error) { next(error); }
};

const getConnections = async (req, res, next, relation) => {
  try {
    const owner = await User.findById(req.params.id).select("followers following isPrivate blockedUsers");
    if (!owner || !canViewAccount(req.user, owner)) return res.status(404).json({ message: "User not found" });
    const ids = [...owner[relation]].reverse();
    const page = Math.max(Number.parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(Number.parseInt(req.query.limit, 10) || 30, 1), 50);
    const selectedIds = ids.slice((page - 1) * limit, page * limit);
    const users = await User.find({ _id: { $in: selectedIds, $nin: req.user.blockedUsers }, blockedUsers: { $ne: req.user._id } }).select("username profilePicture bio isPrivate");
    const byId = new Map(users.map((user) => [user._id.toString(), user]));
    res.json({ users: selectedIds.map((id) => byId.get(id.toString())).filter(Boolean), page, limit, hasMore: page * limit < ids.length });
  } catch (error) { next(error); }
};

export const getFollowers = (req, res, next) => getConnections(req, res, next, "followers");
export const getFollowing = (req, res, next) => getConnections(req, res, next, "following");


// ========================================
// GET USER PROFILE WITH POSTS
// ========================================
export const getUserProfileWithPosts = async (
  req,
  res,
  next
) => {
  try {
    const user = await User.findById(
      req.params.id
    ).select("username displayName profilePicture bio website followers following isPrivate blockedUsers followRequests");

    if (!user) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    if (isBlockedEitherWay(req.user, user)) return res.status(404).json({ message: "User not found" });

    const canView = canViewAccount(req.user, user);
    if (!canView) {
      return res.status(200).json({
        message: "This account is private",
        user: {
          id: user._id, username: user.username, profilePicture: user.profilePicture,
          isPrivate: true, isFollowing: false,
          isRequested: user.followRequests.some((entry) => entry.from.equals(req.user._id)),
          hasMore: false, posts: [],
        },
      });
    }

    const page = Math.max(Number.parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(Number.parseInt(req.query.limit, 10) || 30, 1), 50);
    const filter = { user: req.params.id };
    const [posts, postCount] = await Promise.all([
      Post.find(filter).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit),
      Post.countDocuments(filter),
    ]);

    res.status(200).json({
      message: "User profile fetched successfully",

      user: {
        id: user._id,
        username: user.username,
        displayName: user.displayName,
        profilePicture: user.profilePicture,
        bio: user.bio,
        website: user.website,
        isPrivate: user.isPrivate,
        isFollowing: user.followers.some((id) => id.toString() === req.user._id.toString()),
        isRequested: user.followRequests.some((entry) => entry.from.equals(req.user._id)),
        postCount,
        page,
        limit,
        hasMore: page * limit < postCount,
        followers: user.followers.length,
        following: user.following.length,
        posts,
      },
    });
  } catch (error) {
    next(error);
  }
};


// ========================================
// UPDATE USER PROFILE
// ========================================
export const updateProfile = async (
  req,
  res,
  next
) => {
  try {
    const { bio, displayName, website, isPrivate, username, email } = req.body;
    const cleanupUpload = async () => { if (req.file?.filename) await cloudinary.uploader.destroy(req.file.filename).catch(() => {}); };

    const user = await User.findById(
      req.user._id
    );

    if (!user) {
      await cleanupUpload();
      return res.status(404).json({
        message: "User not found",
      });
    }

    // Update website
    if (website !== undefined) {
      if (typeof website !== "string" || website.length > 2048) { await cleanupUpload(); return res.status(400).json({ message: "Website must be a valid string under 2048 characters" }); }
      if (website) {
        try { if (!["http:", "https:"].includes(new URL(website).protocol)) { await cleanupUpload(); return res.status(400).json({ message: "Website must use HTTP or HTTPS" }); } }
        catch { await cleanupUpload(); return res.status(400).json({ message: "Enter a valid website URL" }); }
      }
      user.website = website;
    }

    if (bio !== undefined && (typeof bio !== "string" || bio.length > 150)) { await cleanupUpload(); return res.status(400).json({ message: "Bio must be a string under 150 characters" }); }
    if (bio !== undefined) user.bio = bio;
    if (displayName !== undefined && (typeof displayName !== "string" || displayName.trim().length > 50)) { await cleanupUpload(); return res.status(400).json({ message: "Display name must be 50 characters or fewer" }); }
    if (displayName !== undefined) user.displayName = displayName.trim();
    if (isPrivate !== undefined) {
      if (![true, false, "true", "false"].includes(isPrivate)) { await cleanupUpload(); return res.status(400).json({ message: "isPrivate must be a boolean" }); }
      user.isPrivate = isPrivate === true || isPrivate === "true";
    }
    if (username !== undefined) {
      const normalizedUsername = typeof username === "string" ? username.trim().toLowerCase() : "";
      if (!/^[a-z0-9._]{3,30}$/.test(normalizedUsername)) { await cleanupUpload(); return res.status(400).json({ message: "Username must be 3–30 letters, numbers, dots, or underscores" }); }
      const existing = await User.findOne({ username: { $regex: `^${normalizedUsername.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, $options: "i" }, _id: { $ne: user._id } }).select("_id");
      if (existing) { await cleanupUpload(); return res.status(409).json({ message: "Username is already taken" }); }
      user.username = normalizedUsername;
    }
    if (email !== undefined) {
      const normalizedEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
      if (normalizedEmail.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) { await cleanupUpload(); return res.status(400).json({ message: "Enter a valid email address" }); }
      user.email = normalizedEmail;
    }

    let oldProfilePictureId;
    // Update profile picture
    if (req.file) {
      oldProfilePictureId = user.profilePictureAsset?.public_id || profilePicturePublicIdFromUrl(user.profilePicture, cloudinary.config().cloud_name);
      user.profilePicture = req.file.path;
      user.profilePictureAsset = { url: req.file.path, public_id: req.file.filename };
    }

    try { await user.save(); }
    catch (error) {
      if (req.file?.filename) await cloudinary.uploader.destroy(req.file.filename).catch(() => {});
      throw error;
    }
    if (oldProfilePictureId) {
      try { await cloudinary.uploader.destroy(oldProfilePictureId); }
      catch { console.error("Profile picture cleanup failed"); }
    }

    res.status(200).json({
      message: "Profile updated successfully",

      user: {
        username: user.username,
        displayName: user.displayName,
        email: user.email,
        bio: user.bio,
        website: user.website,
        profilePicture: user.profilePicture,
        isPrivate: user.isPrivate,
      },
    });
  } catch (error) {
    next(error);
  }
};

