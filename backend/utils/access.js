export const isBlockedEitherWay = (viewer, owner) => {
  if (!viewer || !owner) return false;
  const viewerId = viewer._id?.toString();
  const ownerId = owner._id?.toString();
  if (!viewerId || !ownerId || viewerId === ownerId) return false;
  return (owner.blockedUsers || []).some((id) => id.toString() === viewerId) ||
    (viewer.blockedUsers || []).some((id) => id.toString() === ownerId);
};

export const canViewAccount = (viewer, owner) => {
  if (!viewer || !owner) return false;
  const viewerId = viewer._id?.toString();
  const ownerId = owner._id?.toString();
  if (!viewerId || !ownerId) return false;
  if (viewerId === ownerId) return true;
  if (isBlockedEitherWay(viewer, owner)) return false;
  const follows = (owner.followers || []).some((id) => id.toString() === viewerId);
  return !owner.isPrivate || follows;
};
import User from "../models/User.js";


export const canViewPost = async (viewer, post) => {
  if (!post) return false;
  const ownerId = post.user?._id || post.user;
  const owner = await User.findById(ownerId).select("isPrivate followers blockedUsers");
  return canViewAccount(viewer, owner);
};

export const getVisibleAccountIds = async (viewer) => {
  const current = await User.findById(viewer._id).select("following blockedUsers");
  const following = current?.following || [];
  const blocked = current?.blockedUsers || [];
  const followedIds = following.map((id) => id.toString()).filter((id) => !blocked.some((blockedId) => blockedId.toString() === id));
  const accounts = await User.find({
    blockedUsers: { $ne: viewer._id },
    $or: [{ isPrivate: false }, { _id: { $in: [...followedIds, viewer._id] } }],
    _id: { $nin: blocked },
  }).select("_id");
  return accounts.map((account) => account._id);
};

export const getDiscoverableAccountIds = async (viewer) => {
  const blocked = (viewer?.blockedUsers || []).map((id) => id);
  const accounts = await User.find({
    isPrivate: false,
    _id: { $nin: [...blocked, viewer._id] },
    blockedUsers: { $ne: viewer._id },
  }).select("_id");
  return accounts.map((account) => account._id);
};
