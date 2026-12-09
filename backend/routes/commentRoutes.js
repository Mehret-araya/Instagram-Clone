import express from "express";
import authMiddleware from "../middleware/authMiddleware.js";

import {
  addComment,
  editComment,
  deleteComment,
  addReply,
  editReply,
  deleteReply,
} from "../controllers/commentController.js";

const router = express.Router();

// Add Comment
router.post(
  "/:id",
  authMiddleware,
  addComment
);

router.delete("/:postId/:commentId/replies/:replyId", authMiddleware, deleteReply);
router.put("/:postId/:commentId/replies/:replyId", authMiddleware, editReply);

// Delete Comment
router.delete(
  "/:postId/:commentId",
  authMiddleware,
  deleteComment
);

router.put("/:postId/:commentId", authMiddleware, editComment);

// Add Reply
router.post(
  "/:postId/:commentId/reply",
  authMiddleware,
  addReply
);

export default router;
