
import Message from "../models/Message.js";
import User from "../models/User.js";
import { canViewAccount } from "../utils/access.js";
import { publishNotification } from "../utils/notifications.js";
import { getIO } from "../socket/socket.js";

export const getConversations = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const records = await Message.find({ $or: [{ sender: userId }, { receiver: userId }] })
      .sort({ createdAt: -1 }).limit(500).lean();
    const latest = new Map();
    for (const message of records) {
      const otherId = message.sender.toString() === userId.toString() ? message.receiver.toString() : message.sender.toString();
      if (!latest.has(otherId)) latest.set(otherId, { message, unread: 0 });
      if (message.receiver.toString() === userId.toString() && !message.isRead) latest.get(otherId).unread += 1;
    }
    const users = await User.find({ _id: { $in: [...latest.keys()] } }).select("username profilePicture isPrivate followers blockedUsers");
    const conversations = users.filter((person) => canViewAccount(req.user, person)).map((person) => ({ user: { _id: person._id, username: person.username, profilePicture: person.profilePicture }, lastMessage: latest.get(person._id.toString()).message, unread: latest.get(person._id.toString()).unread }));
    res.json({ conversations });
  } catch (error) { next(error); }
};

// Send Message
export const sendMessage = async (req, res, next) => {
  try {
    const { receiver, text } = req.body;

    // Validate receiver ID
    if (
      typeof receiver !== "string" ||
      !/^[a-f\d]{24}$/i.test(receiver)
    ) {
      return res.status(400).json({
        message: "A valid receiver ID is required",
      });
    }

    // Normalize receiver ID
    const receiverId = receiver.toLowerCase();

    // Validate message text
    if (typeof text !== "string" || !text.trim()) {
      return res.status(400).json({
        message: "Message text is required",
      });
    }

    const trimmedText = text.trim();

    // Limit message length
    if (trimmedText.length > 1000) {
      return res.status(400).json({
        message: "Message cannot exceed 1000 characters",
      });
    }

    // Prevent sending messages to yourself
    if (receiverId === req.user._id.toString()) {
      return res.status(400).json({
        message: "You cannot send a message to yourself",
      });
    }

    // Check that the recipient exists
    const recipient = await User.findById(receiverId);

    if (!recipient) {
      return res.status(404).json({
        message: "Message recipient not found",
      });
    }
    if (!canViewAccount(req.user, recipient)) return res.status(404).json({ message: "Message recipient not found" });

    // Create message using the authenticated user's ID
    const message = await Message.create({
      sender: req.user._id,
      receiver: receiverId,
      text: trimmedText,
    });
    await publishNotification({ receiver: receiverId, sender: req.user._id, type: "message", message: "You received a new message" }).catch(() => {});

    return res.status(201).json({
      message: "Message sent successfully",
      data: message,
    });
  } catch (error) {
    next(error);
  }
};

// Get Conversation
export const getMessages = async (req, res, next) => {
  try {
    const { userId } = req.params;

    // Validate conversation user ID
    if (
      typeof userId !== "string" ||
      !/^[a-f\d]{24}$/i.test(userId)
    ) {
      return res.status(400).json({
        message: "A valid conversation user ID is required",
      });
    }

    // Normalize conversation user ID
    const conversationUserId = userId.toLowerCase();

    // Prevent requesting a conversation with yourself
    if (conversationUserId === req.user._id.toString()) {
      return res.status(400).json({
        message: "You cannot open a conversation with yourself",
      });
    }

    const rawPage = req.query.page ?? "1";
    const rawLimit = req.query.limit ?? "50";
    if (!/^\d+$/.test(String(rawPage)) || !/^\d+$/.test(String(rawLimit))) return res.status(400).json({ message: "Page and limit must be whole numbers" });
    const page = Number(rawPage);
    const limit = Number(rawLimit);
    if (page < 1 || page > 10000 || limit < 1 || limit > 100) return res.status(400).json({ message: "Page must be positive and limit must be between 1 and 100" });

    // Check that the other user exists
    const otherUser = await User.findById(conversationUserId);

    if (!otherUser) {
      return res.status(404).json({
        message: "Conversation user not found",
      });
    }
    if (!canViewAccount(req.user, otherUser)) return res.status(404).json({ message: "Conversation user not found" });

    // Retrieve only messages between the authenticated user
    // and the requested conversation user
    const readUpdate = await Message.updateMany({ sender: conversationUserId, receiver: req.user._id, isRead: false }, { $set: { isRead: true, isDelivered: true } });
    if (readUpdate.modifiedCount) {
      try { getIO().to(conversationUserId).emit("messagesRead", { readerId: req.user._id.toString() }); } catch { /* Socket.IO is optional for HTTP history reads. */ }
    }
    const filter = {
      $or: [
        {
          sender: req.user._id,
          receiver: conversationUserId,
        },
        {
          sender: conversationUserId,
          receiver: req.user._id,
        },
      ],
    };
    const [messages, total] = await Promise.all([
      Message.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
      Message.countDocuments(filter),
    ]);
    messages.reverse();


    return res.status(200).json({
      count: messages.length,
      messages,
      conversationUser: { id: otherUser._id, username: otherUser.username, profilePicture: otherUser.profilePicture },
      page,
      limit,
      hasMore: page * limit < total,
    });
  } catch (error) {
    next(error);
  }
};
