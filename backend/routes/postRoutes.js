import express from "express";

import {
  createPost,
  getAllPosts,
  getPostById,
  updatePost,
  deletePost,
} from "../controllers/postController.js";

import authMiddleware from "../middleware/authMiddleware.js";
import upload from "../middleware/uploadMiddleware.js";

const router = express.Router();


// Get All Posts
router.get("/", authMiddleware, getAllPosts);


// Get Single Post
router.get("/:id", authMiddleware, getPostById);


// Create Post
router.post(
  "/",
  authMiddleware,
  upload.fields([{ name: "images", maxCount: 10 }, { name: "image", maxCount: 1 }]),
  createPost
);


// Update Post
router.put(
  "/:id",
  authMiddleware,
  upload.fields([{ name: "images", maxCount: 10 }, { name: "image", maxCount: 1 }]),
  updatePost
);


// Delete Post
router.delete(
  "/:id",
  authMiddleware,
  deletePost
);

export default router;
