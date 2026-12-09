
import mongoose from "mongoose";
import Post from "../models/Post.js";
import { canViewPost } from "../utils/access.js";
import { publishNotification } from "../utils/notifications.js";

const isValidObjectId = (id) => mongoose.isObjectIdOrHexString(id);

// ========================================
// ADD COMMENT
// ========================================
export const addComment = async (req, res, next) => {
  try {
    const text = req.body?.text;

    if (typeof text !== "string" || !text.trim() || text.trim().length > 500) {
      return res.status(400).json({
        message: "Comment text is required",
      });
    }

    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({
        message: "Invalid post ID",
      });
    }

    const post = await Post.findById(req.params.id);

    if (!post) {
      return res.status(404).json({
        message: "Post not found",
      });
    }
    if (!await canViewPost(req.user, post)) return res.status(404).json({ message: "Post not found" });

    post.comments.push({
      user: req.user._id,
      text: text.trim(),
      replies: [],
    });

    await post.save();
    await post.populate("comments.user comments.replies.user", "username profilePicture");

    // Create notification for post owner
    if (post.user.toString() !== req.user._id.toString()) {
      await publishNotification({
        receiver: post.user,
        sender: req.user._id,
        type: "comment",
        post: post._id,
        message: "Someone commented on your post",
      }).catch(() => {});
    }

    res.status(201).json({
      message: "Comment added successfully",
      comments: post.comments,
    });
  } catch (error) {
    next(error);
  }
};

export const editComment = async (req, res, next) => {
  try {
    const { postId, commentId } = req.params;
    const text = req.body?.text;
    if (![postId, commentId].every(isValidObjectId)) return res.status(400).json({ message: "Invalid post or comment ID" });
    if (typeof text !== "string" || !text.trim() || text.trim().length > 500) return res.status(400).json({ message: "Comment text must be between 1 and 500 characters" });
    const post = await Post.findById(postId);
    if (!post || !await canViewPost(req.user, post)) return res.status(404).json({ message: "Post not found" });
    const comment = post.comments.id(commentId);
    if (!comment) return res.status(404).json({ message: "Comment not found" });
    if (comment.user?.toString() !== req.user._id.toString()) return res.status(403).json({ message: "You can only edit your own comments" });
    comment.text = text.trim();
    await post.save();
    await post.populate("comments.user comments.replies.user", "username profilePicture");
    return res.json({ message: "Comment updated", comments: post.comments });
  } catch (error) { next(error); }
};


// ========================================
// DELETE COMMENT
// ========================================
export const deleteComment = async (req, res, next) => {
  try {
    const { postId, commentId } = req.params;

    if (!isValidObjectId(postId) || !isValidObjectId(commentId)) {
      return res.status(400).json({
        message: "Invalid post or comment ID",
      });
    }

    const post = await Post.findById(postId);

    if (!post) {
      return res.status(404).json({
        message: "Post not found",
      });
    }
    if (!await canViewPost(req.user, post)) return res.status(404).json({ message: "Post not found" });

    const comment = post.comments.id(commentId);

    if (!comment) {
      return res.status(404).json({
        message: "Comment not found",
      });
    }

    if (comment.user?.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        message: "You can only delete your own comments",
      });
    }

    const update = await Post.updateOne(
      {
        _id: postId,
        comments: {
          $elemMatch: {
            _id: commentId,
            user: req.user._id,
          },
        },
      },
      {
        $pull: {
          comments: {
            _id: commentId,
            user: req.user._id,
          },
        },
      }
    );

    if (update.modifiedCount === 0) {
      return res.status(404).json({
        message: "Comment not found",
      });
    }

    const updatedPost = await Post.findById(postId).populate(
      "comments.user comments.replies.user",
      "username profilePicture"
    );

    if (!updatedPost) {
      return res.status(404).json({
        message: "Post not found",
      });
    }

    res.status(200).json({
      message: "Comment deleted successfully",
      comments: updatedPost.comments,
    });
  } catch (error) {
    next(error);
  }
};


// ========================================
// ADD REPLY
// ========================================
export const addReply = async (req, res, next) => {

  try {
    const { postId, commentId } = req.params;
    if (!isValidObjectId(postId) || !isValidObjectId(commentId)) return res.status(400).json({ message: "Invalid post or comment ID" });
    const { text } = req.body;

    if (typeof text !== "string" || !text.trim() || text.length > 500) {
      return res.status(400).json({
        message: "Reply text is required",
      });
    }

    const post = await Post.findById(postId);

    if (!post) {
      return res.status(404).json({
        message: "Post not found",
      });
    }
    if (!await canViewPost(req.user, post)) return res.status(404).json({ message: "Post not found" });

    const comment = post.comments.id(commentId);

    if (!comment) {
      return res.status(404).json({
        message: "Comment not found",
      });
    }

    // Add reply
    comment.replies.push({
      user: req.user._id,
      text: text.trim(),
    });

    await post.save();

    // Create notification for comment owner
    if (comment.user.toString() !== req.user._id.toString()) {
      await publishNotification({
        receiver: comment.user,
        sender: req.user._id,
        type: "comment",
        post: post._id,
        message: "Someone replied to your comment",
      }).catch(() => {});
    }

    await post.populate("comments.user comments.replies.user", "username profilePicture");
    res.status(201).json({ message: "Reply added successfully", comments: post.comments });

  } catch (error) {


    next(error);

  }
};

export const editReply = async (req, res, next) => {
  try {
    const { postId, commentId, replyId } = req.params;
    const text = req.body?.text;
    if (![postId, commentId, replyId].every(isValidObjectId)) return res.status(400).json({ message: "Invalid resource identifier" });
    if (typeof text !== "string" || !text.trim() || text.trim().length > 500) return res.status(400).json({ message: "Reply text must be between 1 and 500 characters" });
    const post = await Post.findById(postId);
    if (!post || !await canViewPost(req.user, post)) return res.status(404).json({ message: "Post not found" });
    const reply = post.comments.id(commentId)?.replies.id(replyId);
    if (!reply) return res.status(404).json({ message: "Reply not found" });
    if (reply.user?.toString() !== req.user._id.toString()) return res.status(403).json({ message: "You can only edit your own replies" });
    reply.text = text.trim();
    await post.save();
    await post.populate("comments.user comments.replies.user", "username profilePicture");
    return res.json({ message: "Reply updated", comments: post.comments });
  } catch (error) { next(error); }
};

export const deleteReply = async (req, res, next) => {
  try {
    const { postId, commentId, replyId } = req.params;
    if (![postId, commentId, replyId].every(isValidObjectId)) return res.status(400).json({ message: "Invalid resource identifier" });
    const post = await Post.findById(postId);
    if (!post || !await canViewPost(req.user, post)) return res.status(404).json({ message: "Post not found" });
    const comment = post.comments.id(commentId);
    const reply = comment?.replies.id(replyId);
    if (!reply) return res.status(404).json({ message: "Reply not found" });
    if (reply.user.toString() !== req.user._id.toString()) return res.status(403).json({ message: "You can only delete your own replies" });
    reply.deleteOne();
    await post.save();
    await post.populate("comments.user comments.replies.user", "username profilePicture");
    res.json({ message: "Reply deleted", comments: post.comments });
  } catch (error) { next(error); }
};
