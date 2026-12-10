
import "dotenv/config";

import http from "http";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import mongoose from "mongoose";

import { initSocket } from "./socket/socket.js";
import connectDB from "./config/db.js";
import { getRateLimitKey } from "./utils/rateLimitKey.js";

import authRoutes from "./routes/authRoutes.js";
import postRoutes from "./routes/postRoutes.js";
import userRoutes from "./routes/userRoutes.js";
import likeRoutes from "./routes/likeRoutes.js";
import commentRoutes from "./routes/commentRoutes.js";
import followRoutes from "./routes/followRoutes.js";
import searchRoutes from "./routes/searchRoutes.js";
import exploreRoutes from "./routes/exploreRoutes.js";
import storyRoutes from "./routes/storyRoutes.js";
import messageRoutes from "./routes/messageRoutes.js";
import notificationRoutes from "./routes/notificationRoutes.js";
import savedRoutes from "./routes/savedRoutes.js";

import errorMiddleware from "./middleware/errorMiddleware.js";

const app = express();
const allowedOrigins = (process.env.CLIENT_URL || (process.env.NODE_ENV === "production" ? "" : "http://localhost:5173,http://127.0.0.1:5173"))
  .split(",").map((origin) => origin.trim()).filter(Boolean);

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 100,
  keyGenerator: getRateLimitKey,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many requests. Please try again later.",
  },
});

// Report missing configuration without printing any configured values.
const configurationKeys = [
  "MONGO_URI",
  "JWT_SECRET",
  "CLIENT_URL",
  "CLOUDINARY_CLOUD_NAME",
  "CLOUDINARY_API_KEY",
  "CLOUDINARY_API_SECRET",
];

const missingEnv = configurationKeys.filter(
  (key) => !process.env[key]
);

if (missingEnv.length > 0) console.warn(`Backend configuration is incomplete; missing: ${missingEnv.join(", ")}`);

const PORT = process.env.PORT || 5000;

// Middleware
app.use(
  cors({
    origin: allowedOrigins,
  })
);

app.use(helmet());
app.use(express.json({ limit: "1mb" }));
app.use("/api", (req, res, next) => {
  if (mongoose.connection.readyState !== 1) {
    res.set("Retry-After", "5");
    return res.status(503).json({ message: "The API database is unavailable. Check MongoDB and retry." });
  }
  return next();
});
app.use("/api", apiLimiter);

// Routes
app.use("/api/auth", authRoutes);
app.use("/api/posts", postRoutes);
app.use("/api/users", userRoutes);
app.use("/api/likes", likeRoutes);
app.use("/api/comments", commentRoutes);
app.use("/api/follow", followRoutes);
app.use("/api/search", searchRoutes);
app.use("/api/explore", exploreRoutes);
app.use("/api/stories", storyRoutes);
app.use("/api/saved", savedRoutes);
app.use("/api/messages", messageRoutes);
app.use("/api/notifications", notificationRoutes);

// Health/test route
app.get("/", (req, res) => {
  res.status(200).send("Instagram API Running");
});

app.get("/health", (req, res) => {
  const databaseReady = mongoose.connection.readyState === 1;
  const missingConfiguration = configurationKeys.filter((key) => !process.env[key]);
  const ready = databaseReady && missingConfiguration.length === 0;
  res.status(ready ? 200 : 503).json({
    status: ready ? "ok" : "unavailable",
    database: databaseReady ? "connected" : "disconnected",
    configuration: missingConfiguration.length ? "incomplete" : "configured",
    missingConfiguration,
  });
});

// Centralized error handling must remain after the routes.
app.use(errorMiddleware);

const server = http.createServer(app);

initSocket(server);

// Bind the API immediately; retry database startup without making the port unavailable.
const startDatabaseConnection = async () => {
  try {
    await connectDB();
  } catch (error) {
    const socketCodes = [...new Set(Object.values(error.reason?.servers || {}).map((entry) => entry.error?.code).filter(Boolean))];
    const detail = socketCodes.length ? `; network error ${socketCodes.join(", ")}` : `; ${error.name || "connection error"}`;
    console.error(`MongoDB is unavailable${detail}; database-backed API requests will return 503. Retrying in 5 seconds.`);
    const retry = setTimeout(startDatabaseConnection, 5000);
    retry.unref();
  }
};

server.listen(PORT, "0.0.0.0", () => {
  console.log(`Server listening on port ${PORT}`);
  void startDatabaseConnection();
});
