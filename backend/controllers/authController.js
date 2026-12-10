
import User from "../models/User.js";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import crypto from "crypto";
import { getIO } from "../socket/socket.js";

const revokeActiveSessions = (userId) => {
  try { getIO().to(userId.toString()).emit("sessionRevoked"); } catch { /* Socket.IO may not be initialized in isolated tests. */ }
};

// Register User
export const registerUser = async (req, res, next) => {
  try {
    const { username, email, password } = req.body;

    if (
      typeof username !== "string" ||
      typeof email !== "string" ||
      typeof password !== "string" ||
      !username.trim() ||
      !email.trim() ||
      !password
    ) {
      return res.status(400).json({
        message: "Username, email, and password are required",
      });
    }

    if (password.length < 8 || password.length > 128) {
      return res.status(400).json({
        message: "Password must be between 8 and 128 characters long",
      });
    }

    if (!/^[a-zA-Z0-9._]{3,30}$/.test(username.trim()) || email.trim().length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return res.status(400).json({ message: "Enter a valid email and a username of 3–30 letters, numbers, dots, or underscores" });

    const normalizedEmail = email.trim().toLowerCase();
    const normalizedUsername = username.trim().toLowerCase();

    const existingUser = await User.findOne({
      $or: [
        { email: normalizedEmail },
        { username: { $regex: `^${normalizedUsername.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, $options: "i" } },
      ],
    });

    if (existingUser) {
      return res.status(409).json({
        message: "Email or username is already registered",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await User.create({
      username: normalizedUsername,
      email: normalizedEmail,
      password: hashedPassword,
    });

    res.status(201).json({
      message: "User registered successfully",
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
      },
    });
  } catch (error) {
    next(error);
  }
};

// Login User
export const loginUser = async (req, res, next) => {
  try {
    const { password } = req.body;
    const identifier = req.body?.identifier ?? req.body?.email;

    if (
      typeof identifier !== "string" ||
      typeof password !== "string" ||
      !identifier.trim() ||
      !password
    ) {
      return res.status(400).json({
        message: "Email or username and password are required",
      });
    }

    const normalizedIdentifier = identifier.trim().toLowerCase();
    const isUsername = normalizedIdentifier.startsWith("@") || !normalizedIdentifier.includes("@");
    const lookup = isUsername
      ? { username: { $regex: `^${normalizedIdentifier.replace(/^@/, "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, $options: "i" } }
      : { email: normalizedIdentifier };
    const user = await User.findOne(lookup);

    // Use a generic error to avoid revealing account existence.
    if (!user) {
      return res.status(401).json({
        message: "Invalid email or password",
      });
    }

    const isPasswordCorrect = await bcrypt.compare(
      password,
      user.password
    );

    if (!isPasswordCorrect) {
      return res.status(401).json({
        message: "Invalid email or password",
      });
    }

    if (!process.env.JWT_SECRET) {
      console.error("JWT_SECRET is not configured");

      return res.status(500).json({
        message: "Server authentication is not configured",
      });
    }

    const token = jwt.sign(
      {
        id: user._id,
        tokenVersion: user.tokenVersion || 0,
      },
      process.env.JWT_SECRET,
      {
        expiresIn: "7d",
      }
    );

    res.status(200).json({
      message: "Login successful",
      token,
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body;
    if (typeof email !== "string" || !email.trim()) return res.status(400).json({ message: "Email is required" });
    if (!process.env.RESEND_API_KEY || !process.env.EMAIL_FROM) return res.status(503).json({ message: "Password recovery email is not configured" });
    const generic = { message: "If an account exists for this email, a reset link will be sent." };
    const user = await User.findOne({ email: email.trim().toLowerCase() });
    if (!user) return res.json(generic);
    const token = crypto.randomBytes(32).toString("hex");
    user.passwordResetTokenHash = crypto.createHash("sha256").update(token).digest("hex");
    user.passwordResetExpires = new Date(Date.now() + 30 * 60 * 1000);
    await user.save();
    const clientUrl = (process.env.CLIENT_URL || "http://localhost:5173").split(",")[0].trim();
    const resetUrl = `${clientUrl}/reset-password?token=${encodeURIComponent(token)}`;
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      signal: AbortSignal.timeout(10_000),
      body: JSON.stringify({ from: process.env.EMAIL_FROM, to: [user.email], subject: "Reset your password", html: `<p>Use this link within 30 minutes to reset your password:</p><p><a href="${resetUrl}">Reset password</a></p>` }),
    });
    if (!response.ok) {
      user.passwordResetTokenHash = null; user.passwordResetExpires = null; await user.save();
      return res.status(503).json({ message: "Password recovery email could not be sent" });
    }
    res.json(generic);
  } catch (error) { next(error); }
};

export const resetPassword = async (req, res, next) => {
  try {
    const { token, password } = req.body;
    if (typeof token !== "string" || !/^[a-f\d]{64}$/i.test(token)) return res.status(400).json({ message: "A valid reset token is required" });
    if (typeof password !== "string" || password.length < 8 || password.length > 128) return res.status(400).json({ message: "Password must be between 8 and 128 characters" });
    const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.findOneAndUpdate(
      { passwordResetTokenHash: tokenHash, passwordResetExpires: { $gt: new Date() } },
      { $set: { password: passwordHash, passwordResetTokenHash: null, passwordResetExpires: null }, $inc: { tokenVersion: 1 } },
      { new: true }
    );
    if (!user) return res.status(400).json({ message: "Reset link is invalid or expired" });
    revokeActiveSessions(user._id);
    res.json({ message: "Password reset successfully. Please sign in." });
  } catch (error) { next(error); }
};

export const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (typeof currentPassword !== "string" || typeof newPassword !== "string" || newPassword.length < 8 || newPassword.length > 128) return res.status(400).json({ message: "Current password and a new password of at least 8 characters are required" });
    const user = await User.findById(req.user._id);
    if (!await bcrypt.compare(currentPassword, user.password)) return res.status(401).json({ message: "Current password is incorrect" });
    user.password = await bcrypt.hash(newPassword, 10);
    user.tokenVersion += 1;
    await user.save();
    revokeActiveSessions(user._id);
    res.json({ message: "Password changed. Please sign in again." });
  } catch (error) { next(error); }
};
