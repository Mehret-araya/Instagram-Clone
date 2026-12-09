import Notification from "../models/Notification.js";
import { getIO } from "../socket/socket.js";

export const publishNotification = async (data) => {
  const notification = await Notification.create(data);
  try {
    getIO().to(notification.receiver.toString()).emit("newNotification", notification);
  } catch {
    // A notification remains persisted when Socket.IO is unavailable.
  }
  return notification;
};
