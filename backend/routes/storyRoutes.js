import express from "express";

import authMiddleware from "../middleware/authMiddleware.js";
import storyUpload from "../middleware/storyUploadMiddleware.js";
import {
    createStory,
    getStories,
    viewStory,
    getStoryViewers,
    deleteStory,
} from "../controllers/storyController.js";

const router = express.Router();

// Create Story
router.post(
    "/",
    authMiddleware,
    storyUpload.single("image"),
    createStory
);


// Get Active Stories
router.get(
    "/",
    authMiddleware,
    getStories
);

// View Story
router.put(
    "/:id/view",
    authMiddleware,
    viewStory
);

router.get("/:id/viewers", authMiddleware, getStoryViewers);
router.delete("/:id", authMiddleware, deleteStory);


export default router;
