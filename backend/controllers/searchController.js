import User from "../models/User.js";
import Post from "../models/Post.js";
import { getVisibleAccountIds } from "../utils/access.js";

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const getSearchTerm = (value) => typeof value === "string" && value.trim().length > 0 && value.trim().length <= 50 ? value.trim() : null;
const parsePage = (query) => {
  const rawPage = query.page ?? "1";
  const rawLimit = query.limit ?? "15";
  if (!/^\d+$/.test(String(rawPage)) || !/^\d+$/.test(String(rawLimit))) return { error: "Page and limit must be positive whole numbers" };
  const page = Number(rawPage); const limit = Number(rawLimit);
  if (page < 1 || page > 10000 || limit < 1 || limit > 30) return { error: "Page must be positive and limit must be between 1 and 30" };
  return { page, limit, skip: (page - 1) * limit };
};
const pageMetadata = (pagination, total) => ({ page: pagination.page, limit: pagination.limit, total, hasMore: pagination.page * pagination.limit < total });

export const saveRecentSearch = async (req, res, next) => {
  try {
    const search = req.body?.search;
    if (typeof search !== "string" || !search.trim() || search.trim().length > 100) return res.status(400).json({ message: "Search term must contain 1 to 100 characters" });
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ message: "User not found" });
    const searchTerm = search.trim();
    user.recentSearches = user.recentSearches.filter((item) => item.toLowerCase() !== searchTerm.toLowerCase());
    user.recentSearches.unshift(searchTerm);
    user.recentSearches = user.recentSearches.slice(0, 10);
    await user.save();
    return res.json({ message: "Search saved successfully", recentSearches: user.recentSearches });
  } catch (error) { next(error); }
};

export const getRecentSearches = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).select("recentSearches");
    if (!user) return res.status(404).json({ message: "User not found" });
    return res.json({ recentSearches: user.recentSearches });
  } catch (error) { next(error); }
};

export const searchUsers = async (req, res, next) => {
  try {
    const term = getSearchTerm(req.query.q);
    if (!term) return res.status(400).json({ message: "Search query must contain 1 to 50 characters" });
    const pagination = parsePage(req.query);
    if (pagination.error) return res.status(400).json({ message: pagination.error });
    const regex = { $regex: escapeRegex(term), $options: "i" };
    const filter = { $or: [{ username: regex }, { displayName: regex }], isPrivate: false,
      _id: { $ne: req.user._id, $nin: req.user.blockedUsers }, blockedUsers: { $ne: req.user._id } };
    const [users, total] = await Promise.all([
      User.find(filter).select("username displayName profilePicture bio _id").sort({ username: 1, _id: 1 }).skip(pagination.skip).limit(pagination.limit),
      User.countDocuments(filter),
    ]);
    return res.json({ message: "Users fetched successfully", count: users.length, users, ...pageMetadata(pagination, total) });
  } catch (error) { next(error); }
};

const searchPostResults = async (req, res, next, field) => {
  try {
    const term = getSearchTerm(req.query.q);
    if (!term) return res.status(400).json({ message: "Search query must contain 1 to 50 characters" });
    const pagination = parsePage(req.query);
    if (pagination.error) return res.status(400).json({ message: pagination.error });
    const visibleIds = await getVisibleAccountIds(req.user);
    const queryValue = field === "hashtags" ? term.replace(/^#/, "") : term;
    const filter = { user: { $in: visibleIds }, [field]: { $regex: escapeRegex(queryValue), $options: "i" } };
    const [posts, total] = await Promise.all([
      Post.find(filter).select("user image images caption hashtags createdAt").populate("user", "username displayName profilePicture").sort({ createdAt: -1, _id: -1 }).skip(pagination.skip).limit(pagination.limit),
      Post.countDocuments(filter),
    ]);
    return res.json({ message: field === "hashtags" ? "Hashtags found successfully" : "Posts fetched successfully", count: posts.length, posts, ...pageMetadata(pagination, total) });
  } catch (error) { next(error); }
};

export const searchHashtags = (req, res, next) => searchPostResults(req, res, next, "hashtags");
export const searchPosts = (req, res, next) => searchPostResults(req, res, next, "caption");
