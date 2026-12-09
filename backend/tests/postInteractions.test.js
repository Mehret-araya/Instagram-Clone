import test from "node:test";
import assert from "node:assert/strict";
import User from "../models/User.js";
import Post from "../models/Post.js";

const cloudKeys = ["CLOUDINARY_CLOUD_NAME", "CLOUDINARY_API_KEY", "CLOUDINARY_API_SECRET"];
const previousCloud = new Map(cloudKeys.map((key) => [key, process.env[key]]));
for (const key of cloudKeys) if (!process.env[key]) process.env[key] = `interaction-test-${key.toLowerCase()}`;
const { editComment, editReply, addComment } = await import("../controllers/commentController.js");
const { createPost, updatePost, deletePost } = await import("../controllers/postController.js");
const { likePost } = await import("../controllers/likeController.js");
for (const [key, value] of previousCloud) value === undefined ? delete process.env[key] : process.env[key] = value;

const ownerId = "000000000000000000000001";
const postId = "100000000000000000000001";
const commentId = "200000000000000000000001";
const replyId = "300000000000000000000001";

const fixture = (owner = ownerId) => {
  const reply = { _id: replyId, user: ownerId, text: "reply" };
  const comment = { _id: commentId, user: owner, text: "comment", replies: { id: (id) => id === replyId ? reply : null } };
  const post = { _id: postId, user: ownerId, comments: { id: (id) => id === commentId ? comment : null }, async save() {}, async populate() { return this; } };
  return { post, comment, reply };
};

const response = () => ({ statusCode: 200, body: null, status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; return this; } });
const request = (text, params = {}) => ({ user: { _id: ownerId, blockedUsers: [] }, params: { postId, commentId, replyId, ...params }, body: { text } });
const mockAccess = (t, post) => {
  t.mock.method(Post, "findById", () => Promise.resolve(post));
  t.mock.method(User, "findById", () => ({ select: () => Promise.resolve({ _id: ownerId, isPrivate: false, followers: [], blockedUsers: [] }) }));
};

test("comment owner can edit a comment and reply", async (t) => {
  const { post, comment, reply } = fixture(); mockAccess(t, post);
  let res = response(); await editComment(request(" updated "), res, assert.fail);
  assert.equal(res.statusCode, 200); assert.equal(comment.text, "updated");
  res = response(); await editReply(request(" revised "), res, assert.fail);
  assert.equal(res.statusCode, 200); assert.equal(reply.text, "revised");
});

test("comment edits enforce authorship and the 500 character input limit", async (t) => {
  const { post } = fixture("400000000000000000000001"); mockAccess(t, post);
  let res = response(); await editComment(request("not yours"), res, assert.fail);
  assert.equal(res.statusCode, 403);
  res = response(); await editReply(request("x".repeat(501)), res, assert.fail);
  assert.equal(res.statusCode, 400);
});

test("comments reject oversized user text before mutating a post", async (t) => {
  const { post } = fixture(); mockAccess(t, post);
  let saved = false; post.save = async () => { saved = true; };
  const res = response();
  await addComment({ user: { _id: ownerId }, params: { id: postId }, body: { text: "x".repeat(501) } }, res, assert.fail);
  assert.equal(res.statusCode, 400); assert.equal(saved, false);
});

test("post creation rejects unsupported image counts before database writes", async (t) => {
  const files = Array.from({ length: 11 }, (_, index) => ({ filename: `asset-${index}`, path: `https://cdn.test/${index}` }));
  let created = false;
  t.mock.method(Post, "create", async () => { created = true; });
  const res = response();
  await createPost({ user: { _id: ownerId }, files: { images: files }, body: {} }, res, assert.fail);
  assert.equal(res.statusCode, 400); assert.equal(created, false);
});

test("only the post owner can edit or delete a post", async (t) => {
  const post = { _id: postId, user: "400000000000000000000001", caption: "original", hashtags: [], async save() {} };
  t.mock.method(Post, "findById", async () => post);
  let res = response();
  await updatePost({ user: { _id: ownerId }, params: { id: postId }, body: { caption: "hijacked" }, files: {} }, res, assert.fail);
  assert.equal(res.statusCode, 403); assert.equal(post.caption, "original");
  t.mock.method(Post, "findOneAndDelete", async () => { assert.fail("unauthorized delete reached the database"); });
  res = response();
  await deletePost({ user: { _id: ownerId }, params: { id: postId } }, res, assert.fail);
  assert.equal(res.statusCode, 403);
});

test("blocked viewers cannot like a post", async (t) => {
  const post = { _id: postId, user: "400000000000000000000001" };
  t.mock.method(Post, "findById", () => ({ select: () => Promise.resolve(post) }));
  t.mock.method(Post, "updateOne", async () => { assert.fail("blocked viewer reached like mutation"); });
  t.mock.method(User, "findById", () => ({ select: () => Promise.resolve({ _id: post.user, isPrivate: false, followers: [], blockedUsers: [ownerId] }) }));
  const res = response();
  await likePost({ user: { _id: ownerId, blockedUsers: [] }, params: { id: postId } }, res, assert.fail);
  assert.equal(res.statusCode, 404);
});
