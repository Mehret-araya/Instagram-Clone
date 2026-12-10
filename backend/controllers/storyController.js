
import Story from "../models/Story.js";
import User from "../models/User.js";
import { canViewAccount } from "../utils/access.js";
import { publishNotification } from "../utils/notifications.js";
import cloudinary from "../config/cloudinary.js";
import mongoose from "mongoose";
import { validateStoryUpload } from "../utils/storyValidation.js";

const validStoryId = (id) => mongoose.isObjectIdOrHexString(id);

// Create Story
export const createStory = async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ message: "Please upload a story image or video" });
    if (validateStoryUpload(req.file)) {
      if (req.file.filename) await cloudinary.uploader.destroy(req.file.filename).catch(() => {});
      return res.status(400).json({ message: "Stories support JPEG, PNG, WebP, MP4, WebM, or MOV files up to 50 MB" });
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

    return res.status(201).json({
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
    if (!validStoryId(req.params.id)) return res.status(400).json({ message: "Invalid story ID" });
    const story = await Story.findById(req.params.id);

    if (!story) {
      return res.status(404).json({
        message: "Story not found",
      });
    }
    if (story.expiresAt <= new Date()) return res.status(404).json({ message: "Story not found" });
    const owner = await User.findById(story.user).select("isPrivate followers blockedUsers");
    if (!canViewAccount(req.user, owner)) return res.status(404).json({ message: "Story not found" });

    const update = await Story.updateOne({ _id: story._id, expiresAt: { $gt: new Date() }, viewers: { $ne: req.user._id } }, { $addToSet: { viewers: req.user._id } });
    if (update.modifiedCount > 0 && story.user.toString() !== req.user._id.toString()) {
      await publishNotification({ receiver: story.user, sender: req.user._id, type: "story_view", story: story._id, message: "Someone viewed your story" }).catch(() => {});
    }
    const updatedStory = await Story.findById(story._id).select("viewers");
    if (!updatedStory) return res.status(404).json({ message: "Story not found" });

    return res.status(200).json({
      message: "Story viewed successfully",
      views: updatedStory.viewers.length,
      viewed: updatedStory.viewers.some((viewerId) => viewerId.toString() === req.user._id.toString()),
    });
  } catch (error) {
    next(error);
  }
};

export const getStoryViewers = async (req, res, next) => {
  try {
    if (!validStoryId(req.params.id)) return res.status(400).json({ message: "Invalid story ID" });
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
    const viewerId = req.user._id.toString();
    const blocked = (req.user.blockedUsers || []).map((id) => id.toString());
    const followed = (req.user.following || []).filter((id) => !blocked.includes(id));
    const eligibleOwners = await User.find({
      _id: { $in: [...followed, req.user._id] },
      blockedUsers: { $ne: req.user._id },
      $or: [{ isPrivate: false }, { _id: req.user._id }, { followers: req.user._id }],
    }).select("_id");
    const visibleIds = eligibleOwners.map((owner) => owner._id);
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
      data.viewedByMe = story.viewers.some((viewerId) => viewerId.toString() === req.user._id.toString());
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

export const deleteStory = async (req, res, next) => {
  try {
    if (!validStoryId(req.params.id)) return res.status(400).json({ message: "Invalid story ID" });
    const story = await Story.findById(req.params.id).select("user image mediaType");
    if (!story) return res.status(404).json({ message: "Story not found" });
    if (story.user.toString() !== req.user._id.toString()) return res.status(403).json({ message: "You can only delete your own stories" });
    const deleted = await Story.findOneAndDelete({ _id: story._id, user: req.user._id });
    if (!deleted) return res.status(404).json({ message: "Story not found" });
    let assetCleanupPending = false;
    if (deleted.image?.public_id) {
      try { await cloudinary.uploader.destroy(deleted.image.public_id, { resource_type: deleted.mediaType === "video" ? "video" : "image" }); }
      catch { assetCleanupPending = true; }
    }
    return res.json({ message: "Story deleted", assetCleanupPending });
  } catch (error) { next(error); }
};
