
import Story from "../models/Story.js";
import User from "../models/User.js";
import { canViewAccount, getVisibleAccountIds } from "../utils/access.js";
import { publishNotification } from "../utils/notifications.js";
import cloudinary from "../config/cloudinary.js";

// Create Story
export const createStory = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        message: "Please upload an image",
      });
    }

    const story = await Story.create({
      user: req.user._id,

      image: {
        url: req.file.path,
        public_id: req.file.filename,
      },
      mediaType: req.file.mimetype.startsWith("video/") ? "video" : "image",

      expiresAt: new Date(
        Date.now() + 24 * 60 * 60 * 1000
      ),
    });

    res.status(201).json({
      message: "Story created successfully",
      story,
    });
  } catch (error) {
    if (req.file?.filename) await cloudinary.uploader.destroy(req.file.filename).catch(() => {});
    next(error);
  }
};

// View Story
export const viewStory = async (req, res, next) => {
  try {
    const story = await Story.findById(req.params.id);

    if (!story) {
      return res.status(404).json({
        message: "Story not found",
      });
    }
    if (story.expiresAt <= new Date()) return res.status(404).json({ message: "Story not found" });
    const owner = await User.findById(story.user).select("isPrivate followers blockedUsers");
    if (!canViewAccount(req.user, owner)) return res.status(404).json({ message: "Story not found" });

    // Check whether the authenticated user already viewed it
    const alreadyViewed = story.viewers.some(
      (viewerId) =>
        viewerId.toString() === req.user._id.toString()
    );

    if (!alreadyViewed) {
      story.viewers.push(req.user._id);
      await story.save();
      if (story.user.toString() !== req.user._id.toString()) await publishNotification({ receiver: story.user, sender: req.user._id, type: "story_view", story: story._id, message: "Someone viewed your story" });
    }

    res.status(200).json({
      message: "Story viewed successfully",
      views: story.viewers.length,
    });
  } catch (error) {
    next(error);
  }
};

export const getStoryViewers = async (req, res, next) => {
  try {
    const story = await Story.findById(req.params.id).populate("viewers", "username profilePicture");
    if (!story) return res.status(404).json({ message: "Story not found" });
    if (story.expiresAt <= new Date()) return res.status(404).json({ message: "Story not found" });
    if (story.user.toString() !== req.user._id.toString()) return res.status(403).json({ message: "Only the story owner can see viewers" });
    res.json({ viewers: story.viewers, count: story.viewers.length });
  } catch (error) { next(error); }
};

// Get Active Stories
export const getStories = async (req, res, next) => {
  try {
    const visibleIds = await getVisibleAccountIds(req.user);
    const stories = await Story.find({
      user: { $in: visibleIds },
      expiresAt: {
        $gt: new Date(),
      },
    })
      .populate("user", "username profilePicture")
      .sort({ createdAt: -1 })
      .limit(100);
    const responseStories = stories.map((story) => {
      const isOwner = story.user?._id?.toString() === req.user._id.toString();
      const data = story.toObject();
      data.viewerCount = isOwner ? story.viewers.length : undefined;
      data.viewers = undefined;
      return data;
    });

    res.status(200).json({
      message: "Stories fetched successfully",
      count: responseStories.length,
      stories: responseStories,
    });
  } catch (error) {
    next(error);
  }
};
