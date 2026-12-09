
import User from "../models/User.js";
import { publishNotification } from "../utils/notifications.js";

// Follow User
export const followUser = async (req, res, next) => {
  try {
    const userToFollow = await User.findById(req.params.id);

    if (!userToFollow) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    // Prevent following yourself
    if (userToFollow._id.toString() === req.user._id.toString()) {
      return res.status(400).json({
        message: "You cannot follow yourself",
      });
    }

    if (userToFollow.blockedUsers.some((id) => id.equals(req.user._id))) {
      return res.status(404).json({ message: "User not found" });
    }

    // Find the authenticated user
    const currentUser = await User.findById(req.user._id);

    if (!currentUser) {
      return res.status(404).json({
        message: "Current user not found",
      });
    }

    // Check if already following
    const alreadyFollowing = userToFollow.followers.some(
      (id) => id.toString() === currentUser._id.toString()
    );

    if (alreadyFollowing) {
      return res.status(400).json({
        message: "Already following this user",
      });
    }

    if (userToFollow.isPrivate) {
      const alreadyRequested = userToFollow.followRequests.some(
        (request) => request.from.equals(currentUser._id)
      );
      if (alreadyRequested) {
        return res.status(200).json({ message: "Follow request already pending", requested: true });
      }
      userToFollow.followRequests.push({ from: currentUser._id });
      await userToFollow.save();
      await publishNotification({
        receiver: userToFollow._id,
        sender: currentUser._id,
        type: "follow_request",
        message: "Someone requested to follow you",
      });
      return res.status(202).json({ message: "Follow request sent", requested: true });
    }

    // Add follower and following relationships
    userToFollow.followers.push(currentUser._id);
    currentUser.following.push(userToFollow._id);

    await userToFollow.save();
    await currentUser.save();

    // Create follow notification
    await publishNotification({
      receiver: userToFollow._id,
      sender: currentUser._id,
      type: "follow",
      message: "Someone started following you",
    });

    res.status(200).json({
      message: "User followed successfully",
    });
  } catch (error) {
    next(error);
  }
};

// Unfollow User
export const unfollowUser = async (req, res, next) => {
  try {
    const userToUnfollow = await User.findById(req.params.id);

    if (!userToUnfollow) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    const currentUser = await User.findById(req.user._id);

    if (!currentUser) {
      return res.status(404).json({
        message: "Current user not found",
      });
    }

    // Remove the follower relationship
    userToUnfollow.followers = userToUnfollow.followers.filter(
      (id) => id.toString() !== currentUser._id.toString()
    );

    // Remove the following relationship
    currentUser.following = currentUser.following.filter(
      (id) => id.toString() !== userToUnfollow._id.toString()
    );

    await userToUnfollow.save();
    await currentUser.save();

    res.status(200).json({
      message: "User unfollowed successfully",
    });
  } catch (error) {
    next(error);
  }
};

export const listFollowRequests = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).populate("followRequests.from", "username profilePicture");
    res.json({ requests: user?.followRequests || [] });
  } catch (error) { next(error); }
};

export const respondFollowRequest = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { action } = req.body;
    if (!["accept", "decline"].includes(action)) return res.status(400).json({ message: "Action must be accept or decline" });
    const owner = await User.findById(req.user._id);
    const request = owner?.followRequests.find((entry) => entry.from.equals(id));
    if (!request) return res.status(404).json({ message: "Follow request not found" });
    owner.followRequests = owner.followRequests.filter((entry) => !entry.from.equals(id));
    if (action === "accept") {
      const requester = await User.findById(id);
      if (!requester || requester.blockedUsers.some((blocked) => blocked.equals(owner._id))) return res.status(404).json({ message: "User not found" });
      owner.followers.addToSet(requester._id);
      requester.following.addToSet(owner._id);
      await requester.save();
      await publishNotification({ receiver: requester._id, sender: owner._id, type: "follow", message: "Your follow request was accepted" });
    }
    await owner.save();
    res.json({ message: `Follow request ${action}ed`, action });
  } catch (error) { next(error); }
};

export const blockUser = async (req, res, next) => {
  try {
    if (req.params.id === req.user._id.toString()) return res.status(400).json({ message: "You cannot block yourself" });
    const [owner, target] = await Promise.all([User.findById(req.user._id), User.findById(req.params.id)]);
    if (!target) return res.status(404).json({ message: "User not found" });
    owner.blockedUsers.addToSet(target._id);
    owner.following.pull(target._id);
    owner.followers.pull(target._id);
    owner.followRequests = owner.followRequests.filter((entry) => !entry.from.equals(target._id));
    target.followers.pull(owner._id);
    target.following.pull(owner._id);
    target.followRequests = target.followRequests.filter((entry) => !entry.from.equals(owner._id));
    await Promise.all([owner.save(), target.save()]);
    res.json({ message: "User blocked" });
  } catch (error) { next(error); }
};

export const unblockUser = async (req, res, next) => {
  try {
    const owner = await User.findById(req.user._id);
    owner.blockedUsers.pull(req.params.id);
    await owner.save();
    res.json({ message: "User unblocked" });
  } catch (error) { next(error); }
};
