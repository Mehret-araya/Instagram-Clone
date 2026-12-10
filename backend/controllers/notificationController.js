
import Notification from "../models/Notification.js";
import { canViewPost } from "../utils/access.js";
import mongoose from "mongoose";

// Get User Notifications
export const getNotifications = async (req, res, next) => {
  try {
    const rawPage = req.query.page ?? "1";
    const rawLimit = req.query.limit ?? "20";
    if (!/^\d+$/.test(String(rawPage)) || !/^\d+$/.test(String(rawLimit))) return res.status(400).json({ message: "Page and limit must be whole numbers" });
    const page = Number(rawPage);
    const limit = Number(rawLimit);
    if (page < 1 || page > 10000 || limit < 1 || limit > 50) return res.status(400).json({ message: "Page must be positive and limit must be between 1 and 50" });
    const filter = {
      receiver: req.user._id,
    };
    const [notifications, total, unreadCount] = await Promise.all([Notification.find(filter)
      .populate("sender", "username profilePicture")
      .populate("post")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit).limit(limit), Notification.countDocuments(filter), Notification.countDocuments({ receiver: req.user._id, isRead: false })]);

    for (const notification of notifications) {
      if (notification.post && !await canViewPost(req.user, notification.post)) notification.post = null;
    }

    res.status(200).json({
      count: notifications.length,
      page,
      limit,
      hasMore: page * limit < total,
      unreadCount,
      notifications,
    });
  } catch (error) {
    next(error);
  }
};

// Mark Notification as Read
export const markAsRead = async (req, res, next) => {
  try {
    if (!mongoose.isObjectIdOrHexString(req.params.id)) return res.status(400).json({ message: "Invalid notification ID" });
    const notification = await Notification.findById(
      req.params.id
    );

    if (!notification) {
      return res.status(404).json({
        message: "Notification not found",
      });
    }

    // Only the receiver can mark it as read
    if (
      notification.receiver.toString() !==
      req.user._id.toString()
    ) {
      return res.status(403).json({
        message: "You cannot update this notification",
      });
    }

    notification.isRead = true;

    await notification.save();

    res.status(200).json({
      message: "Notification marked as read",
      notification,
    });
  } catch (error) {
    next(error);
  }
};

