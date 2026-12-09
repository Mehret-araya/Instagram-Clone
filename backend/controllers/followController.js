import mongoose from "mongoose";
import User from "../models/User.js";
import Notification from "../models/Notification.js";
import { publishNotification } from "../utils/notifications.js";
import { isBlockedEitherWay } from "../utils/access.js";

const sameId = (left, right) => left?.toString() === right?.toString();
const hasId = (items = [], id) => items.some((item) => sameId(item?.from || item, id));
const addUnique = (items, id) => {
  if (typeof items.addToSet === "function") items.addToSet(id);
  else if (!hasId(items, id)) items.push(id);
};
const removeId = (items, id) => {
  if (typeof items.pull === "function") items.pull(id);
  else return items.filter((item) => !sameId(item?.from || item, id));
  return items;
};
const validId = (id) => mongoose.isObjectIdOrHexString(id);
const invalidId = (res) => res.status(400).json({ message: "Invalid user ID" });

// Follow an account or request access to a private account.
export const followUser = async (req, res, next) => {
  try {
    if (!validId(req.params.id)) return invalidId(res);
    const target = await User.findById(req.params.id);
    if (!target) return res.status(404).json({ message: "User not found" });
    if (sameId(target._id, req.user._id)) return res.status(400).json({ message: "You cannot follow yourself" });

    const current = await User.findById(req.user._id);
    if (!current) return res.status(404).json({ message: "Current user not found" });
    if (isBlockedEitherWay(current, target)) return res.status(404).json({ message: "User not found" });

    if (hasId(target.followers, current._id) || hasId(current.following, target._id)) {
      addUnique(target.followers, current._id);
      addUnique(current.following, target._id);
      await Promise.all([target.save(), current.save()]);
      return res.json({ following: true, requested: false, followersCount: target.followers.length, followingCount: current.following.length });
    }

    if (target.isPrivate) {
      if (!hasId(target.followRequests, current._id)) {
        const update = await User.updateOne(
          { _id: target._id, isPrivate: true, "followRequests.from": { $ne: current._id } },
          { $push: { followRequests: { from: current._id } } }
        );
        if (update.modifiedCount > 0) {
          await publishNotification({ receiver: target._id, sender: current._id, type: "follow_request", message: "Someone requested to follow you" });
        }
      }
      return res.status(202).json({ following: false, requested: true, message: "Follow request sent" });
    }

    target.followRequests = target.followRequests.filter((request) => !sameId(request.from, current._id));
    addUnique(target.followers, current._id);
    addUnique(current.following, target._id);
    await Promise.all([target.save(), current.save()]);
    await publishNotification({ receiver: target._id, sender: current._id, type: "follow", message: "Someone started following you" });
    return res.json({ following: true, requested: false, followersCount: target.followers.length, followingCount: current.following.length });
  } catch (error) {
    next(error);
  }
};

// Unfollow and also cancel a pending private-account request.
export const unfollowUser = async (req, res, next) => {
  try {
    if (!validId(req.params.id)) return invalidId(res);
    if (sameId(req.params.id, req.user._id)) return res.status(400).json({ message: "You cannot unfollow yourself" });
    const [target, current] = await Promise.all([User.findById(req.params.id), User.findById(req.user._id)]);
    if (!target) return res.status(404).json({ message: "User not found" });
    if (!current) return res.status(404).json({ message: "Current user not found" });
    target.followers = removeId(target.followers, current._id);
    current.following = removeId(current.following, target._id);
    target.followRequests = target.followRequests.filter((request) => !sameId(request.from, current._id));
    await Promise.all([target.save(), current.save()]);
    return res.json({ following: false, requested: false, followersCount: target.followers.length, followingCount: current.following.length });
  } catch (error) {
    next(error);
  }
};

export const listFollowRequests = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).populate("followRequests.from", "username profilePicture");
    const requests = (user?.followRequests || []).map((request) => ({
      id: request._id,
      from: request.from && { _id: request.from._id, username: request.from.username, profilePicture: request.from.profilePicture },
      createdAt: request.createdAt,
    })).filter((request) => request.from);
    return res.json({ requests });
  } catch (error) {
    next(error);
  }
};

export const cancelFollowRequest = async (req, res, next) => {
  try {
    if (!validId(req.params.id)) return invalidId(res);
    const target = await User.findById(req.params.id);
    if (!target) return res.status(404).json({ message: "User not found" });
    const before = target.followRequests.length;
    target.followRequests = target.followRequests.filter((request) => !sameId(request.from, req.user._id));
    let notificationsMarkedRead = 0;
    if (target.followRequests.length !== before) {
      await target.save();
      try {
        const result = await Notification.updateMany({ receiver: target._id, sender: req.user._id, type: "follow_request", isRead: false }, { $set: { isRead: true } });
        notificationsMarkedRead = result.modifiedCount || 0;
      } catch { /* Cancelling the request does not depend on notification cleanup. */ }
    }
    return res.json({ requested: false, notificationsMarkedRead, message: "Follow request cancelled" });
  } catch (error) {
    next(error);
  }
};

export const respondFollowRequest = async (req, res, next) => {
  try {
    if (!validId(req.params.id)) return invalidId(res);
    const { action } = req.body || {};
    if (!["accept", "decline"].includes(action)) return res.status(400).json({ message: "Action must be accept or decline" });
    const owner = await User.findById(req.user._id);
    if (!owner) return res.status(404).json({ message: "User not found" });
    const request = owner.followRequests.find((entry) => sameId(entry.from, req.params.id));
    if (!request) return res.status(404).json({ message: "Follow request not found" });
    const requester = action === "accept" ? await User.findById(req.params.id) : null;
    if (action === "accept" && (!requester || isBlockedEitherWay(owner, requester))) return res.status(404).json({ message: "User not found" });

    owner.followRequests = owner.followRequests.filter((entry) => !sameId(entry.from, req.params.id));
    if (action === "accept") {
      addUnique(owner.followers, requester._id);
      addUnique(requester.following, owner._id);
      await Promise.all([owner.save(), requester.save()]);
      await publishNotification({ receiver: requester._id, sender: owner._id, type: "follow", message: "Your follow request was accepted" });
    } else {
      await owner.save();
    }
    let notificationsMarkedRead = 0;
    try {
      const result = await Notification.updateMany({ receiver: owner._id, sender: req.params.id, type: "follow_request", isRead: false }, { $set: { isRead: true } });
      notificationsMarkedRead = result.modifiedCount || 0;
    } catch { /* The follow decision is already persisted. */ }
    return res.json({ action, following: action === "accept", followersCount: owner.followers.length, notificationsMarkedRead });
  } catch (error) {
    next(error);
  }
};

export const blockUser = async (req, res, next) => {
  try {
    if (!validId(req.params.id)) return invalidId(res);
    if (sameId(req.params.id, req.user._id)) return res.status(400).json({ message: "You cannot block yourself" });
    const [owner, target] = await Promise.all([User.findById(req.user._id), User.findById(req.params.id)]);
    if (!owner) return res.status(404).json({ message: "Current user not found" });
    if (!target) return res.status(404).json({ message: "User not found" });

    addUnique(owner.blockedUsers, target._id);
    owner.following = removeId(owner.following, target._id);
    owner.followers = removeId(owner.followers, target._id);
    owner.followRequests = owner.followRequests.filter((entry) => !sameId(entry.from, target._id));
    target.followers = removeId(target.followers, owner._id);
    target.following = removeId(target.following, owner._id);
    target.followRequests = target.followRequests.filter((entry) => !sameId(entry.from, owner._id));
    await Promise.all([owner.save(), target.save()]);
    let notificationsMarkedRead = 0;
    try {
      const result = await Notification.updateMany({
      type: "follow_request",
      isRead: false,
      $or: [
        { receiver: owner._id, sender: target._id },
        { receiver: target._id, sender: owner._id },
      ],
      }, { $set: { isRead: true } });
      notificationsMarkedRead = result.modifiedCount || 0;
    } catch { /* Blocking is complete even if notification cleanup is unavailable. */ }
    return res.json({ blocked: true, notificationsMarkedRead });
  } catch (error) {
    next(error);
  }
};

export const unblockUser = async (req, res, next) => {
  try {
    if (!validId(req.params.id)) return invalidId(res);
    const owner = await User.findById(req.user._id);
    if (!owner) return res.status(404).json({ message: "User not found" });
    owner.blockedUsers = removeId(owner.blockedUsers, req.params.id);
    await owner.save();
    return res.json({ blocked: false });
  } catch (error) {
    next(error);
  }
};
