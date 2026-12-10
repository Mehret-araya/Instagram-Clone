import { Server } from "socket.io";
import Message from "../models/Message.js";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import { publishNotification } from "../utils/notifications.js";
import { canViewAccount } from "../utils/access.js";

let io;

export const canSocketSendMessage = (currentSender, recipient) =>
    Boolean(currentSender) && canViewAccount(currentSender, recipient);

const notifyConversationContacts = async (userId, event) => {
    const blocked = await User.findById(userId).select("blockedUsers");
    if (!blocked) return;
    const [asSender, asReceiver] = await Promise.all([
        Message.distinct("receiver", { sender: userId }),
        Message.distinct("sender", { receiver: userId }),
    ]);
    const blockedIds = blocked.blockedUsers.map((id) => id.toString());
    const contacts = await User.find({ _id: { $in: [...asSender, ...asReceiver], $nin: blockedIds }, blockedUsers: { $ne: userId } }).select("_id");
    for (const contact of contacts) io.to(contact._id.toString()).emit(event, { userId: userId.toString() });
};

export const authenticateSocket = async (socket, next) => {
        try {
            const token = socket.handshake.auth?.token;

            if (!token) {
                return next(new Error("Authentication required"));
            }

            if (!process.env.JWT_SECRET) {
                return next(
                    new Error("Server authentication is not configured")
                );
            }

            const decoded = jwt.verify(
                token,
                process.env.JWT_SECRET,
                { algorithms: ["HS256"] }
            );

            if (!decoded || !decoded.id) {
                return next(new Error("Invalid authentication token"));
            }

            const user = await User.findById(
                decoded.id
            ).select("_id username blockedUsers tokenVersion");

            if (!user) {
                return next(new Error("User not found"));
            }
            if ((decoded.tokenVersion ?? 0) !== user.tokenVersion) return next(new Error("Session expired"));

            socket.user = user;
            next();
        } catch {
            next(new Error("Invalid or expired token"));
        }
};

export const initSocket = (server) => {
    io = new Server(server, {
        cors: {
            origin: (process.env.CLIENT_URL || "").split(",").map((origin) => origin.trim()).filter(Boolean),
            methods: ["GET", "POST"],
        },
    });

    io.use(authenticateSocket);

    io.on("connection", (socket) => {
        const messageEvents = [];
        const typingEvents = [];
        const typingTimers = new Map();

        // Join the authenticated user's personal room.
        socket.on("join", async () => {
            try {
                const userId = socket.user._id.toString();

                const existingSockets = await io
                    .in(userId)
                    .fetchSockets();

                const wasOnline = existingSockets.length > 0;

                await socket.join(userId);


                if (!wasOnline) {
                    await notifyConversationContacts(userId, "userOnline");
                }
            } catch {
            }
        });

        socket.on("checkOnline", async (data) => {
            const userId = data?.userId;
            if (typeof userId !== "string" || !/^[a-f\d]{24}$/i.test(userId) || userId === socket.user._id.toString()) return;
            try {
                const account = await User.findById(userId).select("isPrivate followers blockedUsers");
                if (!account || !canViewAccount(socket.user, account)) return;
                const active = await io.in(userId.toLowerCase()).fetchSockets();
                socket.emit("presence", { userId: userId.toLowerCase(), online: active.length > 0 });
            } catch { /* Presence is best effort; message access remains server-enforced. */ }
        });

        // Send a real-time message.
        socket.on("sendMessage", async (data, acknowledge) => {
            const reply = (payload) => { if (typeof acknowledge === "function") acknowledge(payload); };
            try {
                const now = Date.now();
                while (messageEvents.length && now - messageEvents[0] > 60_000) messageEvents.shift();
                if (messageEvents.length >= 20) {
                    const error = { message: "Message rate limit reached. Please slow down." };
                    socket.emit("messageError", error); reply({ error: error.message });
                    return;
                }
                messageEvents.push(now);
                if (
                    !data ||
                    typeof data !== "object" ||
                    Array.isArray(data)
                ) {
                    const error = { message: "Invalid message data" }; socket.emit("messageError", error); reply({ error: error.message });
                    return;
                }

                const { receiver, text } = data;

                if (
                    typeof receiver !== "string" ||
                    !/^[a-f\d]{24}$/i.test(receiver)
                ) {
                    const error = { message: "Invalid message recipient" }; socket.emit("messageError", error); reply({ error: error.message });
                    return;
                }

                const receiverId = receiver.toLowerCase();

                if (
                    typeof text !== "string" ||
                    !text.trim()
                ) {
                    const error = { message: "Message text is required" }; socket.emit("messageError", error); reply({ error: error.message });
                    return;
                }

                const trimmedText = text.trim();

                if (trimmedText.length > 1000) {
                    const error = { message: "Message cannot exceed 1000 characters" }; socket.emit("messageError", error); reply({ error: error.message });
                    return;
                }

                // The sender is always taken from the authenticated socket.
                const sender = socket.user._id;

                if (receiverId === sender.toString()) {
                    const error = { message: "You cannot message yourself" }; socket.emit("messageError", error); reply({ error: error.message });
                    return;
                }

                const [senderAccount, recipient] = await Promise.all([
                    User.findById(sender).select("_id blockedUsers tokenVersion"),
                    User.findById(receiverId).select("_id blockedUsers followers isPrivate"),
                ]);

                if (!senderAccount || (senderAccount.tokenVersion ?? 0) !== (socket.user.tokenVersion ?? 0)) {
                    const error = { message: "Your session has expired. Please sign in again." };
                    socket.emit("messageError", error); reply({ error: error.message });
                    return;
                }

                if (!recipient) {
                    const error = { message: "Message recipient not found" };
                    socket.emit("messageError", error); reply({ error: error.message });
                    return;
                }

                if (!canSocketSendMessage(senderAccount, recipient)) {
                    const error = { message: "You cannot message this account" }; socket.emit("messageError", error); reply({ error: error.message });
                    return;
                }

                // Save the message.
                const message = await Message.create({
                    sender,
                    receiver: recipient._id,
                    text: trimmedText,
                });

                // Create the existing message notification.
                await publishNotification({
                    receiver: recipient._id,
                    sender,
                    type: "message",
                    message: "You received a new message",
                }).catch(() => {});

                // Deliver to every active tab in the recipient's room.
                const recipientSockets = await io.in(recipient._id.toString()).fetchSockets();
                if (recipientSockets.length) {
                    await Message.updateOne({ _id: message._id }, { $set: { isDelivered: true } });
                    message.isDelivered = true;
                }
                io.to(recipient._id.toString()).emit(
                    "receiveMessage",
                    message
                );
                io.to(sender.toString()).emit("messageSent", message);
                reply({ message });
            } catch {
                const error = { message: "Unable to send message. Please try again." };
                socket.emit("messageError", error); reply({ error: error.message });
            }
        });

        // Notify all recipient tabs when the sender is typing.
        socket.on("typing", async (data) => {
            const receiverId = data?.receiverId;

            if (
                typeof receiverId !== "string" ||
                !/^[a-f\d]{24}$/i.test(receiverId)
            ) {
                return;
            }

            const normalizedReceiverId = receiverId.toLowerCase();
            const senderId = socket.user._id.toString();

            if (normalizedReceiverId === senderId) {
                return;
            }

            const now = Date.now();
            while (typingEvents.length && now - typingEvents[0] > 10_000) typingEvents.shift();
            if (typingEvents.length >= 30) return;
            typingEvents.push(now);
            try {
                const recipient = await User.findById(normalizedReceiverId).select("isPrivate followers blockedUsers");
                if (!recipient || !canViewAccount(socket.user, recipient)) return;
            } catch { return; }

            socket.to(normalizedReceiverId).emit("userTyping", {
                senderId,
            });
            clearTimeout(typingTimers.get(normalizedReceiverId));
            typingTimers.set(normalizedReceiverId, setTimeout(() => {
                socket.to(normalizedReceiverId).emit("userStoppedTyping", { senderId });
                typingTimers.delete(normalizedReceiverId);
            }, 3500));
        });

        // Notify all recipient tabs when typing stops.
        socket.on("stopTyping", async (data) => {
            const receiverId = data?.receiverId;

            if (
                typeof receiverId !== "string" ||
                !/^[a-f\d]{24}$/i.test(receiverId)
            ) {
                return;
            }

            const normalizedReceiverId = receiverId.toLowerCase();
            const senderId = socket.user._id.toString();

            if (normalizedReceiverId === senderId) {
                return;
            }

            try {
                const recipient = await User.findById(normalizedReceiverId).select("isPrivate followers blockedUsers");
                if (!recipient || !canViewAccount(socket.user, recipient)) return;
            } catch { return; }

            socket.to(normalizedReceiverId).emit("userStoppedTyping", {
                senderId,
            });
            clearTimeout(typingTimers.get(normalizedReceiverId));
            typingTimers.delete(normalizedReceiverId);
        });

        socket.on("markRead", async (data) => {
            const senderId = data?.senderId;
            if (typeof senderId !== "string" || !/^[a-f\d]{24}$/i.test(senderId) || senderId === socket.user._id.toString()) return;
            try {
                const sender = await User.findById(senderId).select("isPrivate followers blockedUsers");
                if (!sender || !canViewAccount(socket.user, sender)) return;
                await Message.updateMany({ sender: senderId, receiver: socket.user._id, isRead: false }, { $set: { isRead: true, isDelivered: true } });
                io.to(senderId.toLowerCase()).emit("messagesRead", { readerId: socket.user._id.toString() });
            } catch {
            }
        });

        // Mark the user offline only after their last connection disconnects.
        socket.on("disconnect", async () => {
            for (const timer of typingTimers.values()) clearTimeout(timer);
            try {
                const userId = socket.user._id.toString();

                // Socket.IO removes the disconnecting socket from its rooms.
                const remainingSockets = await io
                    .in(userId)
                    .fetchSockets();

                if (remainingSockets.length === 0) {
                    await notifyConversationContacts(userId, "userOffline");
                }
            } catch {
            }
        });
    });

    return io;
};

export const getIO = () => {
    if (!io) {
        throw new Error("Socket.IO not initialized");
    }

    return io;
};
