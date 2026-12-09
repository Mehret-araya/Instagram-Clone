import express from "express";
import authMiddleware from "../middleware/authMiddleware.js";
import {
  followUser,
  unfollowUser,
  listFollowRequests,
  cancelFollowRequest,
  respondFollowRequest,
  blockUser,
  unblockUser,
} from "../controllers/followController.js";

const router = express.Router();

// Follow a user
router.post("/:id", authMiddleware, followUser);

// Unfollow a user
router.delete("/:id", authMiddleware, unfollowUser);
router.get("/requests", authMiddleware, listFollowRequests);
router.delete("/requests/:id", authMiddleware, cancelFollowRequest);
router.post("/requests/:id", authMiddleware, respondFollowRequest);
router.post("/block/:id", authMiddleware, blockUser);
router.delete("/block/:id", authMiddleware, unblockUser);

export default router;
